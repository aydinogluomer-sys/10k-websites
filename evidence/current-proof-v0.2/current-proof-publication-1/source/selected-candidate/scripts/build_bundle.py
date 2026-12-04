#!/usr/bin/env python3
"""Create an exact lightweight ZIP without modifying source or existing output."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import zipfile
from distribution import distribution_files, inventory, load_manifest


def build(root, output):
    root, output = Path(root).resolve(strict=True), Path(output).resolve()
    if output.is_relative_to(root):
        raise ValueError('Write bundle outside the source tree')
    before = inventory(root)
    config = load_manifest(root)
    manifest = {'schema_version': 1, 'scope': 'LIGHTWEIGHT_SKILL',
                'version': (root / 'VERSION').read_text(encoding='utf-8').strip(),
                'files': before, 'historical_evidence_included': False}
    output.parent.mkdir(parents=True, exist_ok=True)
    if len(before) + 1 > config['max_files']:
        raise ValueError('Bundle including its manifest exceeds 500 files')
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as bundle:
        rows = [(name, (root / name).read_bytes()) for name in before]
        rows.append(('BUNDLE-MANIFEST.json', (json.dumps(manifest, sort_keys=True, indent=2) + '\n').encode()))
        for name, data in sorted(rows):
            info = zipfile.ZipInfo('10k-websites/' + name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            bundle.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
    if inventory(root) != before:
        raise RuntimeError('Source changed while packaging; do not distribute this archive')
    with zipfile.ZipFile(output) as bundle:
        if bundle.testzip() is not None:
            raise RuntimeError('ZIP CRC failed')
        actual = {name.removeprefix('10k-websites/'): hashlib.sha256(bundle.read(name)).hexdigest()
                  for name in bundle.namelist() if name != '10k-websites/BUNDLE-MANIFEST.json'}
        if actual != before:
            raise RuntimeError('ZIP contents differ from selected source')
    return {'status': 'PASS', 'scope': 'LIGHTWEIGHT_SKILL', 'archive': str(output),
            'files': len(before), 'bytes': output.stat().st_size,
            'sha256': hashlib.sha256(output.read_bytes()).hexdigest(),
            'source_unchanged': True, 'exact_selected_bytes': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(build(args.root, args.out), indent=2))
        return 0
    except (OSError, ValueError, RuntimeError) as error:
        print(json.dumps({'status': 'FAIL', 'error': str(error)}))
        return 1


if __name__ == '__main__':
    sys.exit(main())
