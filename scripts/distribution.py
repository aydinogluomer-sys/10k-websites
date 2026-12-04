#!/usr/bin/env python3
"""One explicit, deterministic distribution inventory for clones and exports."""
import hashlib
import json
import os
from pathlib import Path


class DistributionError(ValueError):
    pass


def _relative(value):
    if not isinstance(value, str) or not value or '\\' in value or ':' in value:
        raise DistributionError('Distribution paths must be nonempty relative POSIX paths')
    path = Path(value)
    if path.is_absolute() or '..' in path.parts or '.' in path.parts:
        raise DistributionError('Distribution path escapes its root: ' + value)
    return path


def load_manifest(root):
    root = Path(root).resolve(strict=True)
    config = json.loads((root / 'distribution.json').read_text(encoding='utf-8-sig'))
    required = {'schema_version', 'name', 'max_files', 'max_file_bytes', 'include_files',
                'include_directories', 'excluded_directory_names', 'excluded_suffixes', 'archive_policy'}
    if set(config) != required or config['schema_version'] != 1 or config['name'] != '10k-websites':
        raise DistributionError('Unsupported distribution manifest')
    for key in ('max_files', 'max_file_bytes'):
        if type(config[key]) is not int or config[key] <= 0:
            raise DistributionError(key + ' must be a positive integer')
    if config['max_files'] > 500 or config['max_file_bytes'] > 25 * 1024 * 1024:
        raise DistributionError('Manifest may not raise the established distribution bounds')
    for key in ('include_files', 'include_directories'):
        if not isinstance(config[key], list) or not config[key] or len(set(config[key])) != len(config[key]):
            raise DistributionError(key + ' must contain unique paths')
        for value in config[key]:
            _relative(value)
    for key in ('excluded_directory_names', 'excluded_suffixes'):
        if not isinstance(config[key], list) or not all(isinstance(v, str) and v for v in config[key]):
            raise DistributionError(key + ' must be a string list')
    return config


def _safe(root, path):
    if path.is_symlink() or not path.resolve().is_relative_to(root):
        raise DistributionError('Symlink or path escape in distribution: ' + str(path))


def distribution_files(root):
    root = Path(root).resolve(strict=True)
    config = load_manifest(root)
    excluded = set(config['excluded_directory_names'])
    suffixes = tuple(config['excluded_suffixes'])
    result = set()
    for value in config['include_files']:
        path = root / _relative(value)
        _safe(root, path)
        if not path.is_file():
            raise DistributionError('Missing distribution file: ' + value)
        result.add(path)
    for value in config['include_directories']:
        directory = root / _relative(value)
        _safe(root, directory)
        if not directory.is_dir():
            raise DistributionError('Missing distribution directory: ' + value)
        for current, directories, files in os.walk(directory, followlinks=False):
            current = Path(current)
            directories[:] = sorted(name for name in directories if name not in excluded)
            for name in directories:
                _safe(root, current / name)
            for name in sorted(files):
                path = current / name
                if suffixes and name.endswith(suffixes):
                    continue
                _safe(root, path)
                result.add(path)
    files = sorted(result, key=lambda path: path.relative_to(root).as_posix())
    if len(files) > config['max_files']:
        raise DistributionError('More than 500 distributable skill files')
    for path in files:
        if path.stat().st_size > config['max_file_bytes']:
            raise DistributionError('Distribution file exceeds 25 MiB: ' + path.relative_to(root).as_posix())
    return files


def inventory(root):
    root = Path(root).resolve(strict=True)
    return {path.relative_to(root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in distribution_files(root)}
