#!/usr/bin/env python3
"""One read-only verification entry; unavailable scopes never become full PASS."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from distribution import inventory
from environment import discover


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def archive_checks(root):
    records, errors = [], []
    base = root / 'evidence'
    for manifest in sorted(base.glob('*/final-manifest.json')) if base.exists() else []:
        try:
            data = json.loads(manifest.read_text(encoding='utf-8-sig'))
            entries = data['files']
            if not isinstance(entries, dict) or not entries:
                raise ValueError('Empty or invalid archive manifest')
            for name, expected in entries.items():
                relative = Path(name)
                target = manifest.parent / relative
                if relative.is_absolute() or relative.drive or '..' in relative.parts or not target.resolve().is_relative_to(manifest.parent.resolve()):
                    raise ValueError('Archive path escapes its root')
                if not target.is_file() or sha(target) != expected['sha256'] or target.stat().st_size != expected['bytes']:
                    raise ValueError('Archive file missing or changed: ' + name)
            records.append({'manifest': manifest.relative_to(root).as_posix(), 'sha256': sha(manifest), 'checked': len(entries)})
        except (OSError, ValueError, KeyError, TypeError) as error:
            errors.append({'manifest': manifest.relative_to(root).as_posix(), 'error': str(error)})
    historical = root / 'docs/evidence/current/inputs.json'
    if historical.is_file():
        try:
            # The v0.1.1 record is history. Resolve it at its commit, never against
            # deliberately changed v0.2 source or by rewriting its expected hashes.
            commit = 'df9d31e9de72d42efa146c1e39cb5a1532696d25'
            data = json.loads(historical.read_text(encoding='utf-8-sig'))
            names = list(data['inputs'])
            request = '\n'.join(commit + ':' + name for name in names) + '\n'
            run = subprocess.run(['git', '-C', str(root), 'cat-file', '--batch'],
                                 input=request.encode(), capture_output=True, timeout=30)
            if run.returncode != 0:
                raise ValueError('Pinned historical Git objects unavailable; use full clone for archive verification')
            offset = 0
            for name in names:
                end = run.stdout.index(b'\n', offset)
                header = run.stdout[offset:end].split()
                if len(header) != 3 or header[1] != b'blob':
                    raise ValueError('Pinned historical object missing: ' + name)
                size = int(header[2])
                body = run.stdout[end + 1:end + 1 + size]
                if hashlib.sha256(body).hexdigest() != data['inputs'][name]:
                    raise ValueError('Pinned historical hash mismatch: ' + name)
                offset = end + size + 2
            records.append({'manifest': historical.relative_to(root).as_posix(),
                            'sha256': sha(historical), 'checked': len(names), 'resolved_at_commit': commit,
                            'current_source_freshness': 'NOT_ASSERTED_HISTORICAL_SNAPSHOT'})
        except (OSError, ValueError, KeyError, TypeError, subprocess.TimeoutExpired) as error:
            errors.append({'manifest': historical.relative_to(root).as_posix(), 'error': str(error)})
    return {'status': 'FAIL' if errors else ('PASS' if records else 'NOT_INCLUDED'),
            'scope': 'ARCHIVE_BYTE_INTEGRITY', 'manifests': records, 'errors': errors,
            'limitation': 'Archive integrity does not mean current source ran those historical tests.'}


def run_command(name, command, root, output, timeout=300):
    start = time.monotonic()
    environment = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1')
    try:
        run = subprocess.run(command, cwd=root, env=environment, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, timeout=timeout)
        data, exit_code = run.stdout, run.returncode
        status = 'PASS' if exit_code == 0 else 'FAIL'
    except subprocess.TimeoutExpired as error:
        data, exit_code, status = error.stdout or b'', None, 'FAIL'
        data += b'\nVerification timeout; no successful completion claimed.\n'
    except OSError as error:
        data, exit_code, status = str(error).encode(), None, 'UNAVAILABLE'
    (output / (name + '.log')).write_bytes(data)
    text = data.decode('utf-8', errors='replace')
    clean = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', text)
    python_skips = [int(value) for value in re.findall(r'skipped=(\d+)', clean)]
    node_skips = [int(value) for value in re.findall(r'^(?:#|ℹ)\s+skipped\s+(\d+)\s*$', clean, re.MULTILINE)]
    node_todos = [int(value) for value in re.findall(r'^(?:#|ℹ)\s+todo\s+(\d+)\s*$', clean, re.MULTILINE)]
    skipped = sum(python_skips) + sum(node_skips)
    test_totals = [int(value) for value in re.findall(r'^(?:#|ℹ)\s+tests\s+(\d+)\s*$', clean, re.MULTILINE)]
    test_passes = [int(value) for value in re.findall(r'^(?:#|ℹ)\s+pass\s+(\d+)\s*$', clean, re.MULTILINE)]
    if skipped and exit_code in (0, 2):
        status = 'PARTIAL'
    if '--test' in command and exit_code == 0 and (not test_totals or not test_passes
            or test_totals[-1] == 0 or test_passes[-1] != test_totals[-1]):
        status = 'PARTIAL'
    if name == 'journey' and exit_code == 2:
        status = 'PARTIAL'
    normalized = [str(value).replace(str(root), '{repo}').replace(str(output), '{report}') for value in command]
    normalized[0] = '{python}' if command[0] == sys.executable else Path(command[0]).name
    return {'name': name, 'status': status, 'exit_code': exit_code,
            'seconds': round(time.monotonic() - start, 3), 'skipped': skipped,
            'node_reported_tests': test_totals[-1] if test_totals else None,
            'node_reported_passed': test_passes[-1] if test_passes else None,
            'todo': sum(node_todos),
            'command_view': normalized, 'log': name + '.log', 'log_sha256': sha(output / (name + '.log'))}


def aggregate(records):
    if any(record['status'] == 'FAIL' for record in records):
        return 'FAIL'
    if any(record['status'] in ('UNAVAILABLE', 'PARTIAL') for record in records):
        return 'PARTIAL'
    return 'PASS' if records else 'NOT_REQUESTED'


def verify(args):
    root, output = args.root.resolve(strict=True), args.out.resolve()
    if output.is_relative_to(root):
        raise ValueError('Verification output must be outside the source tree')
    if bool(args.journey_contract) != bool(args.journey_url):
        raise ValueError('Journey requires both --journey-contract and --journey-url')
    output.mkdir(parents=True, exist_ok=False)
    before = inventory(root)
    capabilities = discover(args.node, args.playwright, args.executable)
    commands = [run_command('bundle', [sys.executable, '-B', str(root / 'scripts/validate_bundle.py'), str(root)], root, output)]
    commands.append(run_command('python-unit', [sys.executable, '-B', str(root / 'tests/run_core.py')], root, output))
    node = capabilities['node']['path']
    node_tests = sorted([*root.glob('tests/runtime/*.test.mjs'), *root.glob('tests/journey/*.test.mjs')])
    if node and node_tests:
        commands.append(run_command('node-unit', [node, '--test', '--test-concurrency=1', *map(str, node_tests)], root, output))
    else:
        commands.append({'name': 'node-unit', 'status': 'UNAVAILABLE', 'reason': 'Node or runtime tests missing'})
    portable = root / 'tests/portable/independent.test.mjs'
    if node and portable.is_file():
        commands.append(run_command('portable-independent', [node, '--test', str(portable)], root, output))
    else:
        commands.append({'name': 'portable-independent', 'status': 'UNAVAILABLE', 'reason': 'Portable tests or Node missing'})
    media = {'status': 'NOT_REQUESTED', 'capability': capabilities['ffmpeg']}
    if args.media:
        if capabilities['ffmpeg']['available'] and capabilities['pillow']['available']:
            media_commands = [run_command('media-' + name, [sys.executable, '-B', '-m', 'unittest', 'discover', '-s', 'tests', '-p', name, '-v'], root, output)
                              for name in ('test_frame_review.py', 'test_image_diff.py', 'test_media_existing.py')]
            media = {'status': aggregate(media_commands), 'commands': media_commands}
        else:
            media = {'status': 'UNAVAILABLE', 'reason': 'Existing FFmpeg/ffprobe and Pillow required; no installation performed'}
    browser = {'status': 'NOT_REQUESTED', 'capability': capabilities['browser']}
    if args.browser:
        if capabilities['browser']['available']:
            browser = run_command('browser', [node, str(root / 'tests/browser-fixture/run-tests.mjs'),
                                  '--playwright', capabilities['browser']['playwright'], '--executable', capabilities['browser']['executable'],
                                  '--out', str(output / 'browser')], root, output, timeout=900)
        else:
            browser = {'status': 'UNAVAILABLE', 'reason': capabilities['browser']['reason']}
    journey = {'status': 'NOT_REQUESTED'}
    if args.journey_contract or args.journey_url:
        if not (args.journey_contract and args.journey_url):
            raise ValueError('Journey requires both --journey-contract and --journey-url')
        if capabilities['browser']['available']:
            journey = run_command('journey', [node, str(root / 'scripts/journey_check.mjs'), '--url', args.journey_url,
                                   '--contract', str(args.journey_contract.resolve()), '--out', str(output / 'journey'),
                                   '--playwright', capabilities['browser']['playwright'], '--executable', capabilities['browser']['executable']],
                                  root, output, timeout=600)
        else:
            journey = {'status': 'UNAVAILABLE', 'reason': capabilities['browser']['reason']}
    archive = archive_checks(root)
    unchanged = before == inventory(root)
    selected = [*commands, *([media] if args.media else []), *([browser] if args.browser else []),
                *([journey] if args.journey_contract or args.journey_url else []), *([archive] if archive['status'] != 'NOT_INCLUDED' else [])]
    status = aggregate(selected)
    if not unchanged:
        status = 'FAIL'
    report = {'schema_version': 1, 'created_at_utc': datetime.now(timezone.utc).isoformat(),
              'status': status, 'scope': 'REQUESTED_LOCAL_CHECKS', 'source_unchanged': unchanged,
              'source_manifest_sha256': hashlib.sha256(json.dumps(before, sort_keys=True, separators=(',', ':')).encode()).hexdigest(),
              'core': {'status': aggregate(commands), 'commands': commands}, 'media': media, 'browser': browser,
              'journey': journey, 'archive': archive, 'capabilities': capabilities,
              'not_verified': ['Unrequested optional scopes', 'Physical mobile/Safari, screen-reader tasks and field performance',
                               'Live provider output/charges, artistic quality and universal conformance'],
              'historical_authority': 'Archived user approvals and request IDs never authorize a new task.'}
    (output / 'verification.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--node')
    parser.add_argument('--playwright')
    parser.add_argument('--executable')
    parser.add_argument('--media', action='store_true')
    parser.add_argument('--browser', action='store_true')
    parser.add_argument('--journey-contract', type=Path)
    parser.add_argument('--journey-url')
    args = parser.parse_args()
    try:
        report = verify(args)
        print(json.dumps({key: report[key] for key in ('status', 'scope', 'source_unchanged')}))
        return 0 if report['status'] == 'PASS' else 1 if report['status'] == 'FAIL' else 2
    except (OSError, ValueError) as error:
        print(json.dumps({'status': 'FAIL', 'error': str(error)}))
        return 1


if __name__ == '__main__':
    sys.exit(main())
