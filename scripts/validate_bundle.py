#!/usr/bin/env python3
"""Check packaging integrity and local documentation references, not creative quality."""
import argparse
import json
from pathlib import Path
import re
import sys


def validate(root):
    root = Path(root).resolve()
    errors = []
    files = sorted(p for p in root.rglob('*') if p.is_file() and '__pycache__' not in p.parts)
    required = ['SKILL.md', 'agents/openai.yaml', 'docs/current-status.md', 'docs/research/source-manifest.json']
    for name in required:
        if not (root / name).is_file():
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
                    if not destination.is_relative_to(root) or not destination.exists():
                        errors.append(f'Broken/outside reference in {path.relative_to(root)}: {target}')
    if len(files) > 500:
        errors.append('More than 500 skill files')
    return {'status': 'PASS' if not errors else 'FAIL', 'files': len(files), 'errors': errors,
            'limitation': 'Structural validation does not prove activation, aesthetics or runtime correctness.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', nargs='?', default=str(Path(__file__).resolve().parents[1]))
    args = parser.parse_args()
    report = validate(args.root)
    print(json.dumps(report, indent=2))
    sys.exit(0 if report['status'] == 'PASS' else 1)
