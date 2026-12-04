#!/usr/bin/env python3
"""Check packaging integrity and local documentation references, not creative quality."""
import argparse
import json
from pathlib import Path
import re
import sys
from distribution import DistributionError, distribution_files


def validate(root):
    root = Path(root).resolve()
    errors = []
    try:
        files = distribution_files(root)
    except (DistributionError, OSError, ValueError, TypeError, KeyError) as error:
        return {'status': 'FAIL', 'files': 0, 'errors': [str(error)],
                'selection': 'distribution.json',
                'limitation': 'Structural validation does not prove activation, aesthetics or runtime correctness.'}
    selected = set(files)
    required = ['SKILL.md', 'agents/openai.yaml', 'distribution.json']
    for name in required:
        if root / name not in selected:
            errors.append(f'Missing: {name}')
    for path in files:
        if path.suffix.lower() in ('.md', '.json', '.yaml', '.mjs', '.py', '.html', '.css', '.svg'):
            try:
                text = path.read_text(encoding='utf-8-sig')
            except UnicodeError:
                errors.append(f'Not UTF-8: {path.relative_to(root)}')
                continue
            if '\ufffd' in text:
                errors.append(f'Replacement character: {path.relative_to(root)}')
            if path.suffix == '.json':
                try:
                    json.loads(text, parse_constant=lambda value: (_ for _ in ()).throw(ValueError(value)))
                except ValueError as error:
                    errors.append(f'Invalid JSON {path.relative_to(root)}: {error}')
            if path.suffix == '.md':
                for link in re.findall(r'\]\(([^)]+)\)', text):
                    target = link.split('#', 1)[0].strip('<>')
                    if not target or re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*:', target) or target.startswith('/'):
                        continue
                    destination = (path.parent / target).resolve()
                    included = destination in selected or (destination.is_dir() and any(
                        item.is_relative_to(destination) for item in selected))
                    if not destination.is_relative_to(root) or not included:
                        errors.append(f'Broken/outside distribution reference in {path.relative_to(root)}: {target}')
    return {'status': 'PASS' if not errors else 'FAIL', 'files': len(files), 'errors': errors,
            'selection': 'distribution.json',
            'limitation': 'Structural validation does not prove activation, aesthetics or runtime correctness.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', nargs='?', default=str(Path(__file__).resolve().parents[1]))
    args = parser.parse_args()
    report = validate(args.root)
    print(json.dumps(report, indent=2))
    sys.exit(0 if report['status'] == 'PASS' else 1)
