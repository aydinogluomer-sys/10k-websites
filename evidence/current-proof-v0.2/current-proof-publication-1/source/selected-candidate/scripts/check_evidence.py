#!/usr/bin/env python3
"""Check declared evidence input hashes against current local files; no authority claim."""
import argparse
import json
from pathlib import Path
import sys
from quality import ContractError, Parser, keys, load_json, require, sha256_file, valid_hash


def check(manifest, root):
    keys(manifest, ('schema_version', 'inputs'))
    require(type(manifest['schema_version']) is int and manifest['schema_version'] == 1, 'schema_version must be 1')
    keys(manifest['inputs'], (), tuple(manifest['inputs']), 'inputs')
    require(manifest['inputs'], 'Empty evidence input set cannot establish freshness')
    root = Path(root).resolve(strict=True)
    require(root.is_dir(), 'Evidence root must be a directory')
    stale = []
    for name, expected in manifest['inputs'].items():
        valid_hash(expected, 'input hash')
        relative = Path(name)
        require(name and not relative.is_absolute() and not relative.drive and '..' not in relative.parts and ':' not in name,
                'Evidence input must be a relative path inside root')
        target = (root / relative).resolve()
        require(target.is_relative_to(root), 'Evidence input resolves outside root')
        if not target.is_file():
            stale.append({'path': name, 'reason': 'missing input'})
        else:
            actual = sha256_file(target)
            if actual != expected:
                stale.append({'path': name, 'reason': 'changed input', 'expected': expected, 'actual': actual})
    return {'status': 'FAIL' if stale else 'PASS', 'freshness': 'STALE' if stale else 'CURRENT_FOR_DECLARED_INPUTS',
            'stale': stale, 'checked': len(manifest['inputs']),
            'limitation': 'Hashes establish byte freshness only for declared inputs, not test execution, complete dependency coverage, approval or reviewer independence.'}


def main(argv=None):
    try:
        parser = Parser(description=__doc__)
        parser.add_argument('manifest')
        parser.add_argument('--root', required=True)
        args = parser.parse_args(argv)
        report = check(load_json(args.manifest), args.root)
        report['manifest_sha256'] = sha256_file(args.manifest)
        print(json.dumps(report, indent=2))
        return 0 if report['status'] == 'PASS' else 1
    except (ContractError, OSError, TypeError, ValueError) as error:
        print(json.dumps({'status': 'INCONCLUSIVE', 'error': str(error)}))
        return 2


if __name__ == '__main__':
    sys.exit(main())
