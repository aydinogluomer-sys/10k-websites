#!/usr/bin/env python3
"""Explicit-target local install: preview, exact conflict binding, backup and restore.

This tool never chooses a skill location or authenticates user authority.
"""
import argparse
from datetime import datetime, timezone
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import stat
import uuid
import zipfile

MAX_PACKED_BYTES = 80 * 1024 * 1024


def sha(data):
    return hashlib.sha256(data).hexdigest()


def safe(path):
    path = Path(path)
    if path.is_symlink() or path.exists() and getattr(path.lstat(), 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 1024):
        raise ValueError('Symlink/reparse targets are not supported')


def inventory(root):
    root = Path(root)
    if not root.exists():
        return {}
    safe(root)
    result = {}
    for path in sorted(root.rglob('*')):
        safe(path)
        if path.is_file():
            result[path.relative_to(root).as_posix()] = sha(path.read_bytes())
    return result


def identity(values):
    return sha(json.dumps(values, sort_keys=True, separators=(',', ':')).encode())


def payload(archive_bytes):
    with zipfile.ZipFile(BytesIO(archive_bytes)) as bundle:
        names = bundle.namelist()
        if len(names) > 500 or len(names) != len({name.casefold() for name in names}):
            raise ValueError('Invalid or duplicate archive inventory')
        if sum(entry.file_size for entry in bundle.infolist()) > 75 * 1024 * 1024:
            raise ValueError('Archive exceeds bounded local installation size')
        files = {}
        for entry in bundle.infolist():
            name = entry.filename
            relative = name.removeprefix('10k-websites/')
            parts = relative.split('/')
            mode = entry.external_attr >> 16
            reserved = {'CON', 'PRN', 'AUX', 'NUL', *(f'COM{i}' for i in range(1, 10)), *(f'LPT{i}' for i in range(1, 10))}
            if name == relative or not relative or '\\' in relative or ':' in relative or any(
                part in ('', '.', '..') or part.rstrip(' .') != part or
                part.split('.')[0].upper() in reserved or any(char in '<>"|?*' or ord(char) < 32 for char in part)
                for part in parts
            ):
                raise ValueError('Unsafe archive path')
            if entry.is_dir() or stat.S_ISLNK(mode) or entry.file_size > 25 * 1024 * 1024:
                raise ValueError('Unsupported archive member')
            files[relative] = bundle.read(entry)
    manifest = json.loads(files['BUNDLE-MANIFEST.json'])
    actual = {name: sha(data) for name, data in files.items() if name != 'BUNDLE-MANIFEST.json'}
    if manifest.get('schema_version') != 1 or manifest.get('scope') != 'LIGHTWEIGHT_SKILL' or actual != manifest['files'] or 'SKILL.md' not in actual:
        raise ValueError('Bundle manifest mismatch')
    return files


def target_path(target):
    target = Path(os.path.abspath(target))
    if target.name != '10k-websites' or not target.parent.is_dir():
        raise ValueError('Choose an existing environment-approved parent and an exact 10k-websites folder')
    for parent in [target, *target.parents]:
        safe(parent)
    if target.exists() and not target.is_dir():
        raise ValueError('Target must be a directory')
    return target


def storage_path(root, target, discovery_root=None):
    """Keep every staged/backup SKILL.md outside the declared discovery tree."""
    if root is None:
        raise ValueError('Apply requires an explicit existing --backup-root outside skill discovery')
    root = Path(os.path.abspath(root))
    discovery = Path(os.path.abspath(discovery_root)) if discovery_root else target.parent
    if not target.is_relative_to(discovery):
        raise ValueError('Discovery root must contain the target')
    for candidate in (root, discovery):
        for parent in (candidate, *candidate.parents):
            safe(parent)
    if not root.is_dir() or root.is_relative_to(discovery):
        raise ValueError('Backup/staging root must be an existing directory outside skill discovery')
    if root.stat().st_dev != target.parent.stat().st_dev:
        raise ValueError('Backup/staging root must be on the target volume for atomic rename')
    return root, discovery


def install(archive, target, apply=False, replace_exact=None, expected_sha256=None, backup_root=None, discovery_root=None):
    archive = Path(archive).resolve(strict=True)
    with archive.open('rb') as stream:
        archive_bytes = stream.read(MAX_PACKED_BYTES + 1)
    if len(archive_bytes) > MAX_PACKED_BYTES:
        raise ValueError('Packed archive exceeds the installation byte limit')
    digest = sha(archive_bytes)
    if expected_sha256 and digest != expected_sha256:
        raise ValueError('Archive SHA256 does not match the supplied release identity')
    files = payload(archive_bytes)
    target = target_path(target)
    before = inventory(target)
    existed = target.exists()
    result = {'status': 'CONFLICT' if existed else 'PREVIEW_READY', 'target': str(target),
              'archive_sha256': digest, 'new_files': len(files), 'existing_files': len(before),
              'existing_inventory_sha256': identity(before), 'applied': False}
    if not apply:
        return result
    storage, discovery = storage_path(backup_root, target, discovery_root)
    if existed and replace_exact != identity(before):
        raise ValueError('Existing user files preserved: inspect preview and bind exact current inventory before replacing')
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:8]
    stage = storage / ('.10k-websites-stage-' + stamp)
    backup = storage / ('10k-websites-backup-' + stamp)
    receipt = storage / (backup.name + '.json')
    stage.mkdir(exist_ok=False)
    for relative, data in files.items():
        destination = stage / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
    wanted = {name: sha(data) for name, data in files.items()}
    if inventory(stage) != wanted or inventory(target) != before or target.exists() != existed:
        raise RuntimeError('Source/target changed during staging; original target preserved')
    record = {'schema_version': 1, 'status': 'PREPARED', 'target': str(target),
              'discovery_root': str(discovery), 'backup': str(backup),
              'original_inventory_sha256': identity(before), 'installed_inventory_sha256': identity(wanted)}
    with receipt.open('x', encoding='utf-8') as output:
        json.dump(record, output, indent=2)
    if existed:
        target.rename(backup)
    try:
        stage.rename(target)
        if inventory(target) != wanted:
            raise RuntimeError('Installed bytes differ')
        record['status'] = 'INSTALLED_VERIFIED'
        receipt.write_text(json.dumps(record, indent=2) + '\n', encoding='utf-8')
    except BaseException:
        if target.exists():
            target.rename(storage / ('10k-websites-failed-' + stamp))
        if existed:
            backup.rename(target)
        raise
    result.update({'status': 'INSTALLED_VERIFIED', 'applied': True,
                   'backup': str(backup) if existed else None, 'receipt': str(receipt),
                   'inventory_sha256': identity(wanted)})
    return result


def restore(backup, target, replace_exact, discovery_root=None):
    target = target_path(target)
    backup = Path(os.path.abspath(backup))
    storage, discovery = storage_path(backup.parent, target, discovery_root)
    safe(backup)
    if not backup.is_dir() or not backup.name.startswith('10k-websites-backup-'):
        raise ValueError('Restore only a named external backup created for this target')
    receipt = storage / (backup.name + '.json')
    safe(receipt)
    record = json.loads(receipt.read_text(encoding='utf-8'))
    before, original = inventory(target), inventory(backup)
    if (record.get('schema_version') != 1 or record.get('status') != 'INSTALLED_VERIFIED' or
            record.get('target') != str(target) or record.get('backup') != str(backup) or
            record.get('discovery_root') != str(discovery) or
            record.get('original_inventory_sha256') != identity(original)):
        raise ValueError('Backup identity/target/receipt mismatch; original files preserved')
    if not target.is_dir() or replace_exact != identity(before):
        raise ValueError('Restore requires exact current inventory; concurrent user edits preserved')
    displaced = storage / ('10k-websites-before-restore-' + uuid.uuid4().hex)
    target.rename(displaced)
    try:
        backup.rename(target)
        if inventory(target) != original:
            raise RuntimeError('Restored bytes differ')
    except BaseException:
        if target.exists():
            target.rename(backup)
        displaced.rename(target)
        raise
    return {'status': 'RESTORED_VERIFIED', 'target': str(target), 'preserved_new_installation': str(displaced),
            'inventory_sha256': identity(original)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--archive', type=Path)
    source.add_argument('--restore', type=Path)
    parser.add_argument('--target', type=Path, required=True)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--replace-exact')
    parser.add_argument('--expected-sha256')
    parser.add_argument('--backup-root', type=Path, help='Existing same-volume directory outside skill discovery; required for apply')
    parser.add_argument('--discovery-root', type=Path, help='Actual skill discovery root; defaults to target parent')
    args = parser.parse_args()
    try:
        if args.restore:
            if not args.apply:
                raise ValueError('Restore is a mutation; require --apply and --replace-exact after review')
            result = restore(args.restore, args.target, args.replace_exact, args.discovery_root)
        else:
            result = install(args.archive, args.target, args.apply, args.replace_exact, args.expected_sha256,
                             args.backup_root, args.discovery_root)
        print(json.dumps(result, indent=2))
        return 0
    except (OSError, ValueError, KeyError, RuntimeError, zipfile.BadZipFile) as error:
        print(json.dumps({'status': 'FAIL', 'error': str(error)}))
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
