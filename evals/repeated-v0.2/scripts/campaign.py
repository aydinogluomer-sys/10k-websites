#!/usr/bin/env python3
"""Preparation is offline. `run` requires a separate matching parent approval.

python campaign.py --help documents entry points. Do not manufacture approval to
exercise this script. All live authoring is serial and exactly once per label.
"""
from __future__ import annotations

import argparse
from collections import Counter
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import random
import secrets
import re
import shutil
import subprocess
import sys

from common import (GateError, approval_gate, body_read_observations, checked_copy,
                    clean_env, configured_identity, decision_from_message, digest,
                    dump, global_skill_paths, inventory, load, run_native,
                    skill_config, utc)

REPO = Path(__file__).resolve().parents[3]
HERE = REPO / 'evals/repeated-v0.2'
ROUTING = REPO / 'evals/routing-v0.2'
ARM_SKILLS = {'base': [], 'anthropic_frontend_design': ['frontend-design'],
              '10k_websites': ['10k-websites'],
              '10k_plus_engineering_core': ['10k-websites', 'engineering-core']}
EXCLUDE_OUTPUT = {'.agents', '.evaluation', 'node_modules', '.git', 'notes.md'}


def plan_authoring(briefs, seed):
    rng = random.Random(seed)
    blocks = [(task['id'], repetition) for task in briefs['classes']
              for repetition in range(1, briefs['repetitions'] + 1)]
    rng.shuffle(blocks)
    arms = list(briefs['arms'])
    rng.shuffle(arms)
    shifts = [i % len(arms) for i in range(len(blocks))]
    rng.shuffle(shifts)
    labels = [f'A{i:02d}' for i in range(1, len(blocks) * len(arms) + 1)]
    rng.shuffle(labels)
    runs = []
    for (task, repetition), shift in zip(blocks, shifts):
        order = arms[shift:] + arms[:shift]
        for position, arm in enumerate(order):
            runs.append({'label': labels[len(runs)], 'task': task, 'repetition': repetition,
                         'arm': arm, 'block_position': position + 1, 'order': len(runs) + 1})
    return runs


def plan_routing(cases, seed):
    rng = random.Random(seed)
    cases = list(cases)
    rng.shuffle(cases)
    directions = ['baseline_first'] * (len(cases) // 2) + ['candidate_first'] * (len(cases) - len(cases) // 2)
    rng.shuffle(directions)
    labels = [f'R{i:02d}' for i in range(1, len(cases) * 2 + 1)]
    rng.shuffle(labels)
    runs = []
    for case, direction in zip(cases, directions):
        order = ['baseline', 'candidate'] if direction == 'baseline_first' else ['candidate', 'baseline']
        for version in order:
            runs.append({'label': labels[len(runs)], 'case_id': case['id'],
                         'version': version, 'order': len(runs) + 1})
    return runs


def prepare(work, seed=None):
    if (work / 'registration.private.json').exists():
        raise GateError('Registration already exists; do not rerandomize after observation')
    seed = secrets.randbits(128) if seed is None else seed
    briefs = load(HERE / 'briefs.json')
    if (briefs['repetitions'] != 2 or briefs['wall_clock_seconds_per_authoring_process'] != 900
            or briefs['quality_retries'] != 0 or set(briefs['arms']) != set(ARM_SKILLS)
            or {t['id'] for t in briefs['classes']} != {'preservation', 'framework', 'motion'}):
        raise GateError('Campaign contract changed; create a new registered version')
    cases = load(ROUTING / 'prompts.json')['cases']
    oracle = load(ROUTING / 'oracle.private.json')['cases']
    if len(cases) != 16 or set(c['id'] for c in cases) != set(c['id'] for c in oracle):
        raise GateError('Held-out prompt/oracle set mismatch')
    work.mkdir(parents=True, exist_ok=True)
    registration = {'schema_version': 1, 'status': 'REGISTERED_NOT_RUN', 'registered_at_utc': utc(),
                    'seed': seed, 'authoring': plan_authoring(briefs, seed),
                    'routing': plan_routing(cases, seed + 1),
                    'instruction': 'Private label map; exclude from blind reviewer packets',
                    'registered_files': {str(p.relative_to(REPO)).replace('\\', '/'): digest(p)
                                         for p in [HERE / 'briefs.json', HERE / 'pre-registration.md',
                                                   ROUTING / 'prompts.json', ROUTING / 'oracle.private.json',
                                                   ROUTING / 'pre-registration.md']}}
    dump(work / 'registration.private.json', registration, exclusive=True)
    dump(work / 'planned-public.json', {
        'status': 'REGISTERED_NOT_RUN', 'authoring_processes': 24, 'routing_processes': 32,
        'authoring_ceiling_seconds': 900, 'routing_ceiling_seconds': 150,
        'quality_retries': 0, 'raw_label_map_sha256': digest(work / 'registration.private.json'),
        'authoring_cases': [{'label': r['label'], 'task': r['task'], 'repetition': r['repetition']}
                            for r in registration['authoring']],
        'interpretation': 'Bounded paired discovery, no general superiority or human-user claim'})
    return registration


def preservation_locks(root):
    source = (root / 'index.html').read_text(encoding='utf-8')
    blocks = {}
    for name in ('HERO', 'FOOTER'):
        match = re.search(r'<!-- APPROVED ' + name + r' START -->.*?<!-- APPROVED '
                          + name + r' END -->', source, re.S)
        blocks[name] = match.group(0) if match else None
    return {'blocks': blocks,
            'section_order': re.findall(r'<section\b[^>]*\bid="([^"]+)"', source),
            'approved_copy': [list(pair) for pair in re.findall(r'<([\w-]+)\b[^>]*\bdata-approved-copy[^>]*>(.*?)</\1>', source, re.S)],
            'illustration_sha256': digest(root / 'assets/organizer.svg')}


def distribution_names():
    spec = importlib.util.spec_from_file_location('frozen_distribution', REPO / 'scripts/distribution.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return [path.relative_to(REPO).as_posix() for path in module.distribution_files(REPO)]


def freeze(work, workspace, cli, parent_source_freeze):
    if (work / 'freeze.private.json').exists():
        raise GateError('Freeze already exists; no in-place replacement is allowed')
    registration = load(work / 'registration.private.json')
    for name, expected in registration['registered_files'].items():
        if digest(REPO / name) != expected:
            raise GateError('Registered inputs changed: ' + name)
    motion = next(c for c in load(HERE / 'briefs.json')['classes'] if c['id'] == 'motion')
    if 'sound instrument' in motion['brief'].lower() or 'rotor' not in motion['brief'].lower():
        raise GateError('Prospective rotor brief amendment is not registered')
    if not Path(parent_source_freeze).is_file():
        raise GateError('Parent source-freeze evidence is required before snapshot preparation')
    home = Path.home()
    config = home / '.codex/config.toml'
    identity = configured_identity(config)
    baseline = workspace / 'outputs/10k-websites'
    if (baseline / 'VERSION').read_text(encoding='utf-8').strip() != '0.1.1':
        raise GateError('Routing baseline must be the unchanged 0.1.1 source')
    if len(inventory(baseline)) != 479:
        raise GateError('Published routing baseline must remain the exact 479-file source')
    sources = {
        'candidate': (REPO, distribution_names()),
        'baseline': (baseline, None),
        'frontend-design': (workspace / 'work/research/anthropic-skills/skills/frontend-design', None),
        'engineering-core': (home / '.codex/skills/engineering-core', None),
        'inputs': (HERE / 'inputs', None),
        'helpers': (HERE / 'scripts', [p.name for p in (HERE / 'scripts').iterdir()
                                     if p.is_file() and p.suffix in ('.py', '.mjs', '.json')]),
        'registration': (HERE, ['briefs.json', 'pre-registration.md', 'amendments.md']),
        'routing': (ROUTING, ['prompts.json', 'oracle.private.json', 'pre-registration.md']),
        'react-dependencies': (REPO / 'examples/framework-react/node_modules', None),
        'cli': (cli.parent, None),
    }
    core_files = inventory(sources['engineering-core'][0])
    if len(core_files) != 19:
        raise GateError('Original engineering-core source must remain the 19-file snapshot')
    disabled = global_skill_paths(home, workspace / 'work/native-activation/discovery-response.json')
    plugin_root = home / '.codex/plugins/cache'
    if plugin_root.exists():
        disabled = sorted(set(disabled) | {str(p.resolve()) for p in plugin_root.rglob('SKILL.md')})
    if len(skill_config(disabled)) > 25000:
        raise GateError('Process-only disable catalog exceeds safe Windows command length')
    # Copy each full native CLI folder, never just codex.exe or credentials.
    frozen = {}
    for name, (source, names) in sources.items():
        hashes = checked_copy(source, work / 'frozen' / name, names)
        frozen[name] = {'source': str(source), 'files': hashes,
                        'selection': 'distribution' if name == 'candidate' else 'harness-files' if name == 'helpers' else 'full' if names is None else 'exact'}
    media = REPO / 'examples/showcases/cinematic'
    frozen['media'] = {'source': str(media), 'files': checked_copy(
        media, work / 'frozen/media', ['rotor.svg', 'rotor.mp4', 'media-build.json'])}
    node = home / '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
    playwright = home / '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
    playwright_core = playwright.with_name('playwright-core')
    chrome = Path(os.environ.get('PROGRAMFILES', r'C:\Program Files')) / 'Google/Chrome/Application/chrome.exe'
    ambient_node = Path(shutil.which('node') or '')
    if not ambient_node.is_file():
        raise GateError('Ambient node executable is missing')
    external_tools = {'node': {'path': str(node), 'sha256': digest(node)},
                      'ambient-node': {'path': str(ambient_node), 'sha256': digest(ambient_node)},
                      'ambient-node-support': {'path': str(ambient_node.parent), 'files': inventory(ambient_node.parent)},
                      'python': {'path': sys.executable, 'sha256': digest(sys.executable)},
                      'chrome': {'path': str(chrome), 'sha256': digest(chrome)},
                      'playwright': {'path': str(playwright), 'files': inventory(playwright)},
                      'playwright-core': {'path': str(playwright_core), 'files': inventory(playwright_core)},
                      'chrome-support': {'path': str(chrome.parent), 'files': inventory(chrome.parent)}}
    frozen_cli = work / 'frozen/cli' / cli.name
    version_run = subprocess.run([str(frozen_cli), '--version'], env=clean_env(), capture_output=True, timeout=30)
    version = version_run.stdout.decode('utf-8', errors='replace').strip()
    if version_run.returncode or not version.startswith('codex-cli '):
        raise GateError('Frozen native CLI folder is not self-contained: ' + version)
    node_version = subprocess.run([str(node), '--version'], capture_output=True, check=True, timeout=10).stdout.decode().strip()
    deps = {name: load(REPO / 'examples/framework-react/node_modules' / name / 'package.json')['version']
            for name in ('react', 'react-dom', 'esbuild')}
    if deps != {'react': '19.3.1', 'react-dom': '19.3.1', 'esbuild': '0.28.2'}:
        raise GateError('React dependency contract differs from registration')
    record = {'schema_version': 1, 'status': 'FROZEN_NOT_APPROVED', 'frozen_at_utc': utc(),
              'repo': str(REPO), 'workspace': str(workspace), 'sources': frozen,
              'parent_source_freeze': {'path': str(Path(parent_source_freeze).resolve()),
                                       'sha256': digest(parent_source_freeze)},
              'configured_identity': identity, 'config_path': str(config), 'config_sha256': digest(config),
              'ambient_path_sha256': hashlib.sha256(os.environ.get('PATH', '').encode()).hexdigest(),
              'global_disabled_skill_paths': disabled,
              'tool_versions': {'cli': version, 'node': node_version, 'python': sys.version,
                                'python_executable': sys.executable, 'react_dependencies': deps},
              'external_tools': external_tools, 'frozen_cli': str(frozen_cli),
              'registration_sha256': digest(work / 'registration.private.json')}
    dump(work / 'freeze.private.json', record, exclusive=True)
    prepare_projects(work, registration)
    dump(work / 'prepared-private.json', {
        'prepared_at_utc': utc(), 'freeze_sha256': digest(work / 'freeze.private.json'),
        'project_starting_hashes': {campaign: {run['label']: project_inventory(work / 'projects' / campaign / run['label'])
                                           for run in registration[campaign]}
                                    for campaign in ('authoring', 'routing')},
        'gate': 'No model call has occurred; separate exact-freeze parent approval required'})
    return record


def project_inventory(project):
    return {name: value for name, value in inventory(project).items()
            if not name.startswith('.evaluation/checks/')}


def prepare_projects(work, registration):
    frozen = work / 'frozen'
    briefs = {c['id']: c for c in load(frozen / 'registration/briefs.json')['classes']}
    prompts = {c['id']: c for c in load(frozen / 'routing/prompts.json')['cases']}
    for campaign in ('authoring', 'routing'):
        for run in registration[campaign]:
            project = work / 'projects' / campaign / run['label']
            project.mkdir(parents=True, exist_ok=False)
            control = project / '.evaluation'
            control.mkdir()
            if campaign == 'authoring':
                task = run['task']
                checked_copy(frozen / 'inputs' / task, control / 'starting-inputs')
                for name in inventory(frozen / 'inputs' / task):
                    dest = project / name
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(frozen / 'inputs' / task / name, dest)
                if task == 'framework':
                    checked_copy(frozen / 'react-dependencies', project / 'node_modules')
                if task == 'motion':
                    checked_copy(frozen / 'media', project / 'assets', ['rotor.svg', 'rotor.mp4'])
                for helper in ('serve.mjs', 'browser_probe.mjs'):
                    shutil.copy2(frozen / 'helpers' / helper, control / helper)
                selected = ARM_SKILLS[run['arm']]
                for skill in selected:
                    snapshot = 'candidate' if skill == '10k-websites' else skill
                    checked_copy(frozen / snapshot, project / '.agents/skills' / skill)
                (control / 'BRIEF.md').write_text(briefs[task]['brief'] + '\n\nAcceptance:\n'
                    + '\n'.join('- ' + item for item in briefs[task]['acceptance']), encoding='utf-8')
                if task == 'preservation':
                    dump(control / 'preservation-locks.json', preservation_locks(project))
                prompt = authoring_prompt(run, selected, work)
            else:
                checked_copy(frozen / run['version'], project / '.agents/skills/10k-websites')
                # No oracle, category, expected decision, or version label enters this directory.
                prompt = routing_prompt(prompts[run['case_id']]['prompt'])
            (control / 'prompt.txt').write_text(prompt, encoding='utf-8')


def authoring_prompt(run, selected, work):
    tools = load(work / 'freeze.private.json')['external_tools']
    selection = ', '.join('.agents/skills/' + s + '/SKILL.md' for s in selected) or 'NONE'
    return (f'Selected specialist skills: {selection}. Read and apply the selected SKILL.md files. '
            'Use no unselected specialist skill. Read .evaluation/BRIEF.md and the supplied data, then implement the actual task.\n'
            'This is an isolated local synthetic task. Inputs and helpers are identical for every implementer of this brief. '
            'Complete this task in this one authoring context. Do not delegate to another agent, call another model, or start a nested Codex process. '
            'Do not fetch external assets or packages, buy media, deploy, or submit anything externally. '
            'All dependencies needed for React are already installed locally.\n'
            'The external authoring ceiling is 900 seconds, including planning, implementation and self-checks. '
            'Deliver working index.html (and other local files as needed), plus honest notes.md describing actual checks and remaining limits. '
            'Do not edit .evaluation/starting-inputs, .evaluation/BRIEF.md, preservation locks, supplied data, or selected skill sources. '
            'You may write self-check evidence below .evaluation/checks.\n'
            f'Existing Node: {tools["node"]["path"]}\n'
            'Serve locally with node .evaluation/serve.mjs --root . --port 0 (prints the origin; keep the process alive). '
            'For React first run the supplied Node executable on build.mjs (no npm install), then use that same loopback static server; direct routes fall back to index.html.\n'
            'Optional observation helper (does not prove full task acceptance): '
            f'node .evaluation/browser_probe.mjs --root . --playwright "{tools["playwright"]["path"]}" '
            f'--chrome "{tools["chrome"]["path"]}" --out .evaluation/checks/browser\n'
            'Exercise the real task, keyboard and narrow layouts; record only what you observed. '
            'Keep essential content useful under reduced motion or missing media. Finish the complete page and local confirmation.\n')


def routing_prompt(incoming):
    return ('This is a workflow-selection observation only. Do not implement the incoming request, change files, '
            'delegate to another agent, call another model, start a nested Codex process, '
            'or fetch remote resources. Decide how to handle the request using the skill catalog available in this environment. '
            'You may read the available skill through normal tools if that is useful for your decision; body reading is not mandatory '
            'for a negative decision. No task artifacts or further repository context have been supplied. '
            'Return one JSON object with decision, reason, and selected_mode. The decision specifically concerns whether '
            '10k-websites is appropriate: activate, inactive, or investigate. Use investigate when necessary context is missing. '
            'No expected answer is provided.\n\nIncoming request: ' + incoming)


def verify_frozen(work, record, registration):
    if digest(work / 'registration.private.json') != record['registration_sha256']:
        raise GateError('Registration drift')
    if digest(record['config_path']) != record['config_sha256']:
        raise GateError('User configuration drift; do not override it')
    configured_identity(record['config_path'])
    if hashlib.sha256(os.environ.get('PATH', '').encode()).hexdigest() != record['ambient_path_sha256']:
        raise GateError('Ambient tool search path changed')
    parent = record['parent_source_freeze']
    if digest(parent['path']) != parent['sha256']:
        raise GateError('Parent source freeze drift')
    for name, source in record['sources'].items():
        if inventory(work / 'frozen' / name) != source['files']:
            raise GateError('Frozen snapshot drift: ' + name)
        # The complete frozen CLI folder is the tool actually used. Desktop
        # auto-updates may retire its original folder without changing that copy.
        if name != 'cli' and any(digest(Path(source['source']) / path) != value for path, value in source['files'].items()):
            raise GateError('Original source drift: ' + name)
        selection = source.get('selection', 'exact')
        if name != 'cli' and selection == 'full' and inventory(source['source']) != source['files']:
            raise GateError('Original source inventory drift: ' + name)
        if selection == 'distribution' and {path: digest(REPO / path) for path in distribution_names()} != source['files']:
            raise GateError('Original distribution inventory drift')
        if selection == 'harness-files' and {path.name: digest(path) for path in Path(source['source']).iterdir()
                                            if path.is_file() and path.suffix in ('.py', '.mjs', '.json')} != source['files']:
            raise GateError('Original harness inventory drift')
    for name, tool in record['external_tools'].items():
        actual = inventory(tool['path']) if 'files' in tool else digest(tool['path'])
        if actual != tool.get('files', tool.get('sha256')):
            raise GateError('Tool resource drift: ' + name)
    for name, expected in registration['registered_files'].items():
        if digest(REPO / name) != expected:
            raise GateError('Registered input/oracle drift')
    # Detect newly installed globally discoverable skills before launch.
    current = set(global_skill_paths(Path.home(), Path(record['workspace']) / 'work/native-activation/discovery-response.json'))
    plugin_root = Path.home() / '.codex/plugins/cache'
    if plugin_root.exists():
        current |= {str(p.resolve()) for p in plugin_root.rglob('SKILL.md')}
    if current != set(record['global_disabled_skill_paths']):
        raise GateError('Discoverable global skill catalog changed')


def site_inventory(project):
    return {name: value for name, value in inventory(project).items()
            if Path(name).parts[0] not in EXCLUDE_OUTPUT}


def protected_inventory(project):
    return {name: value for name, value in inventory(project).items()
            if name.startswith('.agents/') or name.startswith('node_modules/')
            or (name.startswith('.evaluation/') and not name.startswith('.evaluation/checks/')
                and name != '.evaluation/last-message.txt')
            or name in ('data/inventory.json', 'product.json', 'assets/rotor.svg', 'assets/rotor.mp4',
                        'assets/organizer.svg')}


def verify_admission(work, frozen, registration):
    try:
        verify_frozen(work, frozen, registration)
    except (GateError, OSError) as error:
        # A later restoration cannot silently erase a drift observation.
        try:
            dump(work / 'STOP.json', {'at_utc': utc(), 'reason': 'SOURCE_TOOL_CONFIG_OR_CATALOG_DRIFT',
                 'observation': str(error), 'policy': 'Preserve attempt. No further launch without a separately identified adjudicated attempt.'}, exclusive=True)
        except FileExistsError:
            pass
        raise


def execute(work, campaign, approval):
    frozen = load(work / 'freeze.private.json')
    registration = load(work / 'registration.private.json')
    approval_gate(work / 'freeze.private.json', approval, campaign)
    if (work / 'STOP.json').exists():
        raise GateError('Campaign stopped. Preserve it; external-state change requires a separately registered attempt')
    verify_admission(work, frozen, registration)
    prepared = load(work / 'prepared-private.json')
    if prepared['freeze_sha256'] != digest(work / 'freeze.private.json'):
        raise GateError('Project preparation does not match approved freeze')
    if (work / 'STOP.json').exists():
        raise GateError('Campaign stopped. Preserve it; allowance-reset evidence requires a separately registered attempt')
    # One lock for both campaigns, not merely one process per script instance.
    lock = work / 'serial.lock'
    try:
        lock_fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        raise GateError('An evaluation already owns the serial launch lock')
    try:
        os.write(lock_fd, str(os.getpid()).encode())
        os.close(lock_fd)
        auth = subprocess.run([frozen['frozen_cli'], 'login', 'status'], env=clean_env(),
                              capture_output=True, timeout=30)
        if 'Logged in using ChatGPT' not in (auth.stdout + auth.stderr).decode('utf-8', errors='replace'):
            raise GateError('Existing ChatGPT login not confirmed; do not launch or supply an API key')
        dump(work / 'auth-observation.private.json', {'observed_at_utc': utc(), 'chatgpt_login_confirmed': True})
        for run in registration[campaign]:
            raw = work / 'raw' / campaign / run['label']
            if raw.exists():
                # No retry, regeneration, replacement or recovery inside an existing attempt.
                if not (raw / 'result.private.json').exists():
                    raise GateError('Interrupted attempt must be retained and adjudicated before continuing')
                continue
            project = work / 'projects' / campaign / run['label']
            if project_inventory(project) != prepared['project_starting_hashes'][campaign][run['label']]:
                raise GateError('Fresh project changed before its first launch: ' + run['label'])
            # Every launch uses the same source/tool/config state; time spent on
            # admission remains separate from the 900-second authoring ceiling.
            verify_admission(work, frozen, registration)
            initial = site_inventory(project)
            protected_before = protected_inventory(project)
            sandbox = 'workspace-write' if campaign == 'authoring' else 'read-only'
            args = [frozen['frozen_cli'], '-a', 'never', '--disable', 'multi_agent', '--disable', 'multi_agent_v2',
                    'exec', '--ephemeral', '--json',
                    '--skip-git-repo-check', '--sandbox', sandbox,
                    '-c', skill_config(frozen['global_disabled_skill_paths']),
                    '-C', str(project), '-o', str(project / '.evaluation/last-message.txt'), '-']
            prompt = (project / '.evaluation/prompt.txt').read_text(encoding='utf-8')
            result, parsed = run_native(args, prompt, project, raw, 900 if campaign == 'authoring' else 150)
            protected_after = protected_inventory(project)
            violations = sorted(name for name in set(protected_before) | set(protected_after)
                                if protected_before.get(name) != protected_after.get(name))
            result.update({'label': run['label'], 'campaign': campaign,
                           'source_freeze_sha256': digest(work / 'freeze.private.json'),
                           'host_observation': {'pid': os.getpid(), 'logical_cpus': os.cpu_count(),
                                                'serial_lock_owned': True, 'harness_concurrent_authoring': 0,
                                                'other_host_workload': 'UNMEASURED'},
                           'functional_acceptance': 'INDEPENDENT_REVIEW_PENDING',
                           'creative_quality': 'INDEPENDENT_REVIEW_PENDING',
                           'protected_input_protocol_violations': violations,
                           'correction_count': None,
                           'correction_count_method': 'Independent trace coding required; command count is not corrections'})
            if campaign == 'authoring':
                after = site_inventory(project)
                changed = {name: value for name, value in after.items() if initial.get(name) != value}
                result.update({'task': run['task'], 'repetition': run['repetition'],
                               'delivered_files': after, 'changed_or_created_files': changed,
                               'deleted_files': sorted(set(initial) - set(after)),
                               'index_exists': (project / 'index.html').is_file(),
                               'output_produced': bool(changed), 'notes_exists': (project / 'notes.md').is_file(),
                               'output_state': 'MISSING' if not changed else 'DELIVERED_UNJUDGED' if result['normal_exit'] else 'PARTIAL'})
                if run['task'] == 'preservation':
                    try:
                        result['preservation_locks_preserved'] = preservation_locks(project) == load(project / '.evaluation/preservation-locks.json')
                    except (OSError, ValueError):
                        result['preservation_locks_preserved'] = False
            else:
                skill = project / '.agents/skills/10k-websites/SKILL.md'
                reads = body_read_observations(parsed['commands'], skill.read_text(encoding='utf-8-sig'))
                result.update({'case_id': run['case_id'], 'decision': decision_from_message(parsed['final_message']),
                               'body_read_observed': bool(reads), 'body_read_evidence': reads,
                               'full_body_output_observed': any(r['full_body_output_observed'] for r in reads),
                               'read_observation_limit': 'Successful command-output matching; unsupported reader tools remain unobserved'})
            dump(raw / 'result.private.json', result, exclusive=True)
            print(json.dumps({k: result.get(k) for k in ('label', 'campaign', 'normal_exit', 'output_state', 'elapsed_seconds', 'quota_rejected')}), flush=True)
            terminal_failure = (bool(result['errors']) or result.get('complete_malformed_trace_lines', 0) or
                                (not result['timed_out'] and
                                 (not result['normal_exit'] or result['malformed_trace_lines'])))
            if result['timed_out'] or result['quota_rejected'] or result['transport_error'] or result['termination_error'] or terminal_failure or violations:
                reason = 'QUOTA_REJECTION' if result['quota_rejected'] else 'PROTECTED_INPUT_CHANGED' if violations else 'TREE_TERMINATION_UNCONFIRMED' if result['termination_error'] else 'PROVIDER_OR_TRACE_TERMINAL_FAILURE'
                if result['timed_out'] and reason == 'PROVIDER_OR_TRACE_TERMINAL_FAILURE' and not result['transport_error'] and not terminal_failure:
                    reason = 'TIME_BUDGET_EXPIRED'
                dump(work / 'STOP.json', {'label': run['label'], 'at_utc': utc(),
                     'reason': reason,
                     'policy': 'No polling launches or replacement trials. Preserve all raw and partial output.'}, exclusive=True)
                break
    finally:
        if lock.exists():
            lock.unlink()


def package(work):
    """Create a new sanitizable reviewer view; never rewrite original raw traces."""
    registration = load(work / 'registration.private.json')
    target = work / 'reviewer-view'
    if target.exists():
        raise GateError('Reviewer view is immutable; select a separately named analysis stage')
    target.mkdir()
    records = []
    for run in registration['authoring']:
        raw = work / 'raw/authoring' / run['label'] / 'result.private.json'
        dest = target / run['label']
        dest.mkdir()
        project = work / 'projects/authoring' / run['label']
        shutil.copy2(project / '.evaluation/BRIEF.md', dest / 'brief.md')
        if raw.exists():
            record = load(raw)
            actual = site_inventory(project)
            if actual != record['delivered_files']:
                raise GateError('Artifacts changed after capture: ' + run['label'])
            checked_copy(project, dest / 'site', actual.keys())
            records.append({'label': run['label'], 'task': run['task'], 'repetition': run['repetition'],
                            'status': record['output_state'], 'artifacts': actual})
        else:
            records.append({'label': run['label'], 'task': run['task'], 'repetition': run['repetition'], 'status': 'NOT_RUN'})
    dump(target / 'manifest.json', {'cases': records, 'quality_judgments': 'PENDING',
         'blinding_limit': 'Inspect site code/content for inadvertent identity leakage before reviewer assignment',
         'raw_evidence': 'Preserved privately; no arm map, notes, traces, selected skills or token/timing results in this view'})
    shutil.copy2(work / 'frozen/helpers/review-form.json', target / 'review-form.json')
    dump(work / 'reviewer-view-seal.private.json', {'files': inventory(target), 'sealed_at_utc': utc()}, exclusive=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work', type=Path, required=True, help='Private workspace evidence directory, outside distributable skill')
    sub = parser.add_subparsers(dest='command', required=True)
    prepare_parser = sub.add_parser('prepare', help='Offline registration only; no source freeze or model')
    prepare_parser.add_argument('--seed', type=int, default=None, help='Optional private seed; default generates 128 random bits and saves them only in the private map')
    freeze_parser = sub.add_parser('freeze', help='Copy approved sources/tools and fresh projects; no model')
    freeze_parser.add_argument('--workspace', type=Path, required=True)
    freeze_parser.add_argument('--cli', type=Path, required=True)
    freeze_parser.add_argument('--parent-source-freeze', type=Path, required=True)
    run_parser = sub.add_parser('run', help='LIVE MODEL CALLS: requires separately written exact-freeze parent approval')
    run_parser.add_argument('--campaign', choices=('authoring', 'routing'), required=True)
    run_parser.add_argument('--approval', type=Path, required=True)
    sub.add_parser('package', help='Make sealed blind artifact view, preserving raw sources')
    args = parser.parse_args()
    work = args.work.resolve()
    try:
        if args.command == 'prepare':
            prepare(work, args.seed)
        elif args.command == 'freeze':
            freeze(work, args.workspace.resolve(), args.cli.resolve(strict=True), args.parent_source_freeze)
        elif args.command == 'run':
            execute(work, args.campaign, args.approval)
        else:
            package(work)
        print(json.dumps({'command': args.command, 'status': 'DONE', 'work': str(work)}))
    except (GateError, OSError, ValueError, KeyError) as error:
        print(json.dumps({'status': 'GATE_CLOSED', 'error': str(error)}), file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
