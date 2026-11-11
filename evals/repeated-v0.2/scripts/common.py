"""Shared offline preparation, immutable evidence, and native-process observation.

Importing this module never launches a model. No credentials or config are copied.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from datetime import datetime, timezone
from native_owner import OwnedJob, gated_arguments


class GateError(RuntimeError):
    pass


def utc():
    return datetime.now(timezone.utc).isoformat()


def digest(path):
    value = hashlib.sha256()
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def dump(path, value, *, exclusive=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('x' if exclusive else 'w', encoding='utf-8', newline='\n') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2, sort_keys=True)
        stream.write('\n')


def inventory(root):
    root = Path(root).resolve(strict=True)
    result = {}
    for path in sorted(root.rglob('*')):
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise GateError('Snapshot may not contain symlinks: ' + str(path))
        if path.is_file():
            result[path.relative_to(root).as_posix()] = digest(path)
    return result


def checked_copy(source, target, names=None):
    source, target = Path(source).resolve(strict=True), Path(target)
    if target.exists():
        raise GateError('Refusing to overwrite snapshot: ' + str(target))
    names = sorted(names if names is not None else inventory(source))
    for name in names:
        relative = Path(name)
        if relative.is_absolute() or '..' in relative.parts or ':' in name:
            raise GateError('Escaping snapshot path')
        original = source / relative
        if original.is_symlink() or not original.resolve().is_relative_to(source):
            raise GateError('Escaping or symlinked snapshot input')
        dest = target / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(original, dest)
    expected = {name: digest(source / name) for name in names}
    if inventory(target) != expected:
        raise GateError('Copy verification failed')
    return expected


def clean_env():
    env = os.environ.copy()
    for name in ('OPENAI_API_KEY', 'CODEX_API_KEY', 'OPENAI_ADMIN_KEY'):
        env.pop(name, None)
    return env


def configured_identity(config):
    # Read only these two non-secret fields. Never serialize the configuration.
    text = Path(config).read_text(encoding='utf-8-sig')
    result = {}
    for name in ('model', 'model_reasoning_effort'):
        match = re.search(r'^' + name + r'\s*=\s*"([^"\n]+)"', text, re.M)
        result[name] = match.group(1) if match else None
    if result != {'model': 'gpt-6.1-sol', 'model_reasoning_effort': 'medium'}:
        raise GateError('Configured model/reasoning drift; no override is allowed')
    return result


def global_skill_paths(home, discovery=None):
    result = set()
    for root in (Path(home) / '.codex/skills', Path(home) / '.agents/skills'):
        if root.exists():
            result.update(str(p.resolve()) for p in root.rglob('SKILL.md'))
    if discovery and Path(discovery).exists():
        for row in load(discovery).get('result', {}).get('data', []):
            for skill in row.get('skills', []):
                if skill.get('scope') != 'repo' and skill.get('path'):
                    result.add(str(Path(skill['path']).resolve()))
    return sorted(result)


def skill_config(disabled):
    return 'skills.config=[' + ','.join(
        '{path=' + json.dumps(str(p).replace('\\', '/')) + ',enabled=false}'
        for p in sorted(disabled)) + ']'


def parse_trace(text):
    events, malformed = [], 0
    for line in text.splitlines():
        try:
            events.append(json.loads(line))
        except json.JSONDecodeError:
            malformed += 1
    completed = [e for e in events if e.get('type') == 'turn.completed']
    messages = [e.get('item', {}).get('text', '') for e in events
                if e.get('type') == 'item.completed'
                and e.get('item', {}).get('type') == 'agent_message']
    commands = [e['item'] for e in events if e.get('type') == 'item.completed'
                and e.get('item', {}).get('type') == 'command_execution']
    return {'turn_completed': bool(completed),
            'usage': completed[-1].get('usage') if completed else None,
            'errors': [e for e in events if e.get('type') in ('error', 'turn.failed')],
            'malformed_lines': malformed, 'commands': commands,
            'final_message': messages[-1] if messages else None,
            'event_types': {kind: sum(e.get('type') == kind for e in events)
                            for kind in sorted({e.get('type', 'UNKNOWN') for e in events})}}


def quota_observed(stdout, stderr):
    # Search only provider error events and stderr; task text containing "429"
    # must not turn into a fabricated quota rejection.
    errors = parse_trace(stdout)['errors']
    evidence = stderr + '\n' + json.dumps(errors)
    return bool(re.search(r'usage[_ ]limit|rate_limit_exceeded|too many requests|'
                          r'status(?: code)?[:= ]+429\b|"status"\s*:\s*429\b', evidence, re.I))


def body_read_observations(commands, skill_text):
    """Conservative actual-output evidence, independent of model's declaration.

    A body observation requires a successful read command naming the selected
    skill and several non-frontmatter source lines present in its real output.
    Reading a header, listing a path, or echoing a path is not body evidence.
    This does not claim the entire body was read. Unsupported reader tools are
    explicitly unobserved, rather than inferred from injected catalog metadata.
    """
    body = re.sub(r'^---\s*\n.*?\n---\s*\n', '', skill_text, count=1, flags=re.S)
    lines = [line.strip() for line in body.splitlines()
             if len(line.strip()) >= 60 and not line.lstrip().startswith('#')]
    observed = []
    for command in commands:
        text = command.get('command', '')
        output = command.get('aggregated_output', '')
        read_form = re.search(r'get-content|\bcat\b|\btype\b|read_text|read_bytes|'
                              r'readfile|\bsed\b|\bhead\b|\btail\b', text, re.I)
        if (command.get('exit_code') == 0 and read_form
                and re.search(r'10k-websites[/\\].*?SKILL\.md|10k-websites[/\\]SKILL\.md', text, re.I)):
            hits = sum(line in output for line in lines)
            if hits >= min(3, len(lines)) and lines:
                observed.append({'command': text, 'matching_body_lines': hits,
                                 'available_body_lines': len(lines),
                                 'full_body_output_observed': all(line in output for line in lines)})
    return observed


def decision_from_message(message):
    try:
        value = json.loads(re.sub(r'^```(?:json)?\s*|\s*```$', '', (message or '').strip()))
    except json.JSONDecodeError:
        return None
    if not isinstance(value, dict) or value.get('decision') not in ('activate', 'inactive', 'investigate'):
        return None
    return value


def approval_gate(freeze_path, approval_path, campaign):
    approval = load(approval_path)
    if (approval.get('status') != 'APPROVED_FOR_EXECUTION'
            or approval.get('freeze_sha256') != digest(freeze_path)
            or campaign not in approval.get('campaigns', [])
            or not approval.get('approved_by') or not approval.get('approved_at_utc')):
        raise GateError('Explicit parent approval is absent or does not match the frozen source')


def run_native(args, prompt, cwd, raw, ceiling):
    """Run one new process, once; retain streams even on timeout or transport failure."""
    raw = Path(raw)
    raw.mkdir(parents=True, exist_ok=False)
    (raw / 'prompt.txt').write_text(prompt, encoding='utf-8')
    dump(raw / 'invocation.json', {'args': args, 'started_at_utc': utc(),
         'model_override': None, 'reasoning_override': None,
         'auth': 'Existing ChatGPT login; API-key env removed', 'ceiling_seconds': ceiling})
    started = time.monotonic()
    timeout = False
    termination_error = None
    transport_error = None
    cleanup = None
    job = None
    process = None
    exit_code = None
    with (raw / 'stdout.jsonl').open('wb') as out, (raw / 'stderr.txt').open('wb') as err:
        try:
            job = OwnedJob()
            process = subprocess.Popen(gated_arguments(), cwd=cwd, env=clean_env(), stdin=subprocess.PIPE,
                                       stdout=out, stderr=err)
            # This owned launcher blocks on input. Assignment happens BEFORE it
            # can start the native executable, closing the descendant race.
            job.assign(process)
            process.stdin.write((json.dumps({'args': args, 'prompt': prompt}) + '\n').encode('utf-8'))
            process.stdin.close()
            while process.poll() is None:
                time.sleep(.25)
                if quota_observed((raw / 'stdout.jsonl').read_text(encoding='utf-8', errors='replace'),
                                  (raw / 'stderr.txt').read_text(encoding='utf-8', errors='replace')):
                    break
                if time.monotonic() - started >= ceiling:
                    timeout = True
                    break
        except OSError as error:
            transport_error = type(error).__name__ + ': ' + str(error)
        finally:
            # Normal parent exit is not proof that a preview server exited.
            # Drain the owned job on every path, then verify an empty job.
            if job is not None:
                try:
                    cleanup = job.drain()
                except OSError as error:
                    termination_error = 'Owned-job cleanup unverified: ' + str(error)
                finally:
                    try:
                        job.close()
                    except OSError as error:
                        termination_error = 'Owned-job close failed: ' + str(error)
            if process is not None:
                if process.poll() is None:
                    # Only the gated wrapper can be unassigned after an admission
                    # failure; it has not received input and spawned no command.
                    process.kill()
                try:
                    process.wait(timeout=20)
                    exit_code = process.returncode
                except subprocess.TimeoutExpired:
                    termination_error = 'Owned launcher remains live; continuation forbidden.'
                if process.stdin and not process.stdin.closed:
                    process.stdin.close()
    stdout = (raw / 'stdout.jsonl').read_text(encoding='utf-8', errors='replace')
    stderr = (raw / 'stderr.txt').read_text(encoding='utf-8', errors='replace')
    parsed = parse_trace(stdout)
    limited = quota_observed(stdout, stderr)
    terminal_failure = not timeout and (exit_code != 0 or not parsed['turn_completed'] or
                                       bool(parsed['errors']) or parsed['malformed_lines'] > 0)
    if terminal_failure and not transport_error:
        transport_error = 'Native provider/trace terminal outcome was not a clean completed turn; campaign stopped, raw events retained'
    return {'elapsed_seconds': round(time.monotonic() - started, 3),
            'exit_code': exit_code, 'timed_out': timeout, 'quota_rejected': limited,
            'transport_error': transport_error, 'normal_exit': exit_code == 0 and parsed['turn_completed'] and not parsed['errors'] and not parsed['malformed_lines'],
            'termination_error': termination_error, 'process_cleanup': cleanup,
            'turn_completed': parsed['turn_completed'], 'usage': parsed['usage'],
            'errors': parsed['errors'], 'malformed_trace_lines': parsed['malformed_lines'],
            'trace_sha256': digest(raw / 'stdout.jsonl'), 'stderr_sha256': digest(raw / 'stderr.txt'),
            'cost_usd': None, 'resource_cost_interpretation': 'Subscription usage, dollar cost unknown'}, parsed
