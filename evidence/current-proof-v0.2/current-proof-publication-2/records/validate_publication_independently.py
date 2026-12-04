"""Controller's independent exact-byte/structural privacy-view validation."""
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

WORK = Path(__file__).resolve().parent
ROOT = WORK.parents[1]
UNIT = WORK / 'current-proof-publication-1'
OUT = UNIT / 'staging'

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))

def emit(path, data):
    with Path(path).open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2)
        stream.write('\n')

assert not (OUT / 'final-manifest.json').exists()
index = load(OUT / 'source-index.json')
assert len(index['files']) == 526
home = Path.home()
prefixes = [(str(ROOT), ''), (str(home), '<external-runtime:user-home>'),
            ('<external-runtime:chrome>', '<external-runtime:chrome>'),
            ('<external-runtime:nodejs>', '<external-runtime:nodejs>'),
            ('<external-runtime:python-3.14>', '<external-runtime:python-3.14>'),
            ('<external-runtime:python-3.12>', '<external-runtime:python-3.12>')]
expanded = []
for prefix, replacement in prefixes:
    for spelling in [prefix.replace('\\', '\\\\'), prefix, prefix.replace('\\', '/')]:
        if (spelling, replacement) not in expanded:
            expanded.append((spelling, replacement))

def allowed_view(text):
    for prefix, replacement in expanded:
        pattern = re.compile(re.escape(prefix) + r'''(?:[\\/]+[^\\/\r\n"'<>;|,()\[\]{}]+)*''')
        def substitute(match):
            tail = match.group()[len(prefix):].replace('\\\\', '/').replace('\\', '/')
            return (replacement + tail).lstrip('/') if replacement or tail else '<original-project-root>'
        text = pattern.sub(substitute, text)
    return text

changes = []
def equal_facts(original, published, pointer):
    assert type(original) is type(published), (pointer, 'type changed')
    if isinstance(original, dict):
        keys = {allowed_view(k): k for k in original}
        assert len(keys) == len(original) and set(keys) == set(published), (pointer, 'keys changed')
        for new_key, old_key in keys.items():
            equal_facts(original[old_key], published[new_key], pointer + '/' + old_key)
    elif isinstance(original, list):
        assert len(original) == len(published), (pointer, 'list length changed')
        for i, (old, new) in enumerate(zip(original, published)):
            equal_facts(old, new, pointer + '/' + str(i))
    elif isinstance(original, str):
        assert allowed_view(original) == published, (pointer, 'non-whitelisted text change')
        if original != published:
            changes.append(pointer)
    else:
        assert original == published, (pointer, 'fact changed')

derived = []
exact = []
for destination, item in index['files'].items():
    source = ROOT / item['original_project_path']
    target = OUT / destination
    assert source.resolve().is_relative_to(ROOT.resolve())
    assert target.resolve().is_relative_to(OUT.resolve())
    assert sha(source) == item['original_sha256'] and source.stat().st_size == item['original_bytes'], destination
    assert sha(target) == item['published_sha256'] and target.stat().st_size == item['published_bytes'], destination
    if item['kind'] == 'EXACT_ORIGINAL_BYTES':
        assert source.read_bytes() == target.read_bytes(), destination
        exact.append(destination)
    else:
        assert item['kind'] == 'PORTABLE_PRIVACY_DERIVED_VIEW'
        if source.suffix == '.json':
            old, new = load(source), load(target)
            metadata = new.pop('_publication_view')
            assert metadata['original_sha256'] == sha(source)
            assert metadata['kind'] == 'PORTABLE_PRIVACY_DERIVED_VIEW'
            equal_facts(old, new if isinstance(old, dict) else new['record'], destination)
        else:
            text = target.read_text(encoding='utf-8-sig')
            header, body = text.split('\n\n', 1)
            assert '# PORTABLE_PRIVACY_DERIVED_VIEW' in header and sha(source) in header
            assert allowed_view(source.read_text(encoding='utf-8-sig')) == body
        derived.append(destination)
assert len(derived) == 20
for item in index['exact_source_aliases']:
    source = ROOT / item['original_project_path']
    target = OUT / item['byte_identical_included_path']
    assert sha(source) == sha(target) == item['sha256']
    assert source.stat().st_size == target.stat().st_size == item['bytes']

privacy_flags = []
text_count = 0
for file in OUT.rglob('*'):
    if file.is_file() and file.suffix in ('.json', '.md', '.txt', '.log', '.py', '.mjs', '.html', '.css', '.yaml', '.svg'):
        text_count += 1
        text = file.read_text(encoding='utf-8-sig')
        if re.search(r'C:[\\/]+Users[\\/]+|C:[\\/]+Program Files[\\/]+|C:[\\/]+Python(?:312|314)', text, re.I):
            privacy_flags.append(file.relative_to(OUT).as_posix())
assert not privacy_flags, privacy_flags
assert len([name for name in exact if name.startswith('records/showcases-9/') and name.endswith('.png')]) == 168
validation = {
    'status': 'PASS', 'at_utc': datetime.now(timezone.utc).isoformat(),
    'scope': 'Controller independent publication validation only, not new underlying test execution or release acceptance',
    'selected_original_files': len(index['files']), 'exact_original_payloads': len(exact),
    'explicit_derived_views': len(derived), 'changed_json_string_leaves': len(changes),
    'all_other_json_types_lengths_values_preserved': True,
    'exact_source_aliases_checked': len(index['exact_source_aliases']),
    'text_files_scanned': text_count, 'host_absolute_path_flags': [],
    'source_index_sha256': sha(OUT / 'source-index.json'), 'validator_sha256': sha(__file__),
    'limitations': ['Intentional omissions remain hash-bound pointers in exclusions.json',
                    'Source82 contains the frozen candidate progress view, not a new release status',
                    'Original reports use original input/hash references; source-index maps any derived counterpart',
                    'Physical devices/AT unavailable, hosted CI not run, evaluation not claimed by this assembly'],
}
emit(OUT / 'validation.json', validation)
payload = {p.relative_to(OUT).as_posix(): {'sha256': sha(p), 'bytes': p.stat().st_size}
           for p in sorted(OUT.rglob('*')) if p.is_file()}
emit(OUT / 'final-manifest.json', {'scope': 'Validated supporting local proof publication staging, not release acceptance',
     'files': payload, 'manifest_excludes_only_itself': True})
emit(WORK / 'current-proof-independent-validation-1.json', {
    **validation, 'final_manifest_sha256': sha(OUT / 'final-manifest.json'), 'payload_files': len(payload),
    'total_payload_bytes': sum(item['bytes'] for item in payload.values()),
    'originals_unchanged': True, 'repository_addition_performed': False,
})
print(json.dumps({'status': 'PASS', 'payload_files': len(payload), 'exact': len(exact), 'derived': len(derived),
                  'json_string_changes': len(changes), 'manifest_sha256': sha(OUT / 'final-manifest.json')}))
