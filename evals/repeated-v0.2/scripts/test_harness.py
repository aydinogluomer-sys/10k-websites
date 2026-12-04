"""Deterministic preparation/measurement tests. No Codex process or model call."""
import contextlib
import copy
import io
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

from common import (GateError, approval_gate, body_read_observations, checked_copy,
                    clean_env, configured_identity, decision_from_message, digest,
                    dump, inventory, load, parse_trace, quota_evidence,
                    quota_observed, run_native, trace_terminal_failure)
from native_owner import OwnedJob
from campaign import (HERE, ROUTING, plan_authoring, plan_routing,
                      execute, prepare, preservation_locks, protected_inventory,
                      routing_prompt, verify_frozen)

TEST_TMP = HERE / 'scripts/.test-tmp'
TEST_TMP.mkdir(exist_ok=True)


def temporary_directory():
    # Windows AppContainer's redirected TEMP is not reliably writable to child
    # processes. Keep ephemeral test data in the explicitly writable workspace.
    return tempfile.TemporaryDirectory(dir=TEST_TMP)


ANALYTICS_WARNING = ('2026-11-13T01:00:00Z WARN analytics::client: HTTP 400 '
    'invalid_request_error union_tag_invalid; expected tags: '
    '["codex_usage_limit_banner_shown", "codex_usage_limit_banner_cta_clicked", '
    '"arbitrary_rate_limit_exceeded_identifier"]')


class OfflineHarnessTests(unittest.TestCase):
    def test_authoring_balanced_complete_and_reproducible(self):
        data = load(HERE / 'briefs.json')
        runs = plan_authoring(data, 71)
        self.assertEqual(runs, plan_authoring(data, 71))
        self.assertNotEqual(runs, plan_authoring(data, 72))
        self.assertEqual(len(runs), 24)
        self.assertEqual(len({r['label'] for r in runs}), 24)
        for task in ('preservation', 'framework', 'motion'):
            for repetition in (1, 2):
                block = [r for r in runs if r['task'] == task and r['repetition'] == repetition]
                self.assertEqual({r['arm'] for r in block}, set(data['arms']))
                self.assertEqual([r['block_position'] for r in block], [1, 2, 3, 4])
        for arm in data['arms']:
            counts = [sum(r['arm'] == arm and r['block_position'] == pos for r in runs) for pos in (1, 2, 3, 4)]
            self.assertLessEqual(max(counts) - min(counts), 1)

    def test_routing_paired_counterbalanced_and_bilingual(self):
        cases = load(ROUTING / 'prompts.json')['cases']
        oracle = {c['id']: c for c in load(ROUTING / 'oracle.private.json')['cases']}
        runs = plan_routing(cases, 81)
        self.assertEqual(len(runs), 32)
        self.assertEqual(sum(runs[i]['version'] == 'baseline' for i in range(0, 32, 2)), 8)
        self.assertEqual(len({r['label'] for r in runs}), 32)
        for case in cases:
            self.assertEqual({r['version'] for r in runs if r['case_id'] == case['id']}, {'baseline', 'candidate'})
            prompt = routing_prompt(case['prompt'])
            self.assertNotIn(oracle[case['id']]['rationale'], prompt)
            self.assertNotIn('admissible_decisions', prompt)
        for stratum in ('explicit_positive', 'implicit_positive', 'negative', 'ambiguous'):
            chosen = [c for c in cases if oracle[c['id']]['stratum'] == stratum]
            self.assertEqual(sum(c['language'] == 'tr' for c in chosen), 2)
            self.assertEqual(sum(c['language'] == 'en' for c in chosen), 2)

    def test_registration_is_once_only_without_subprocess(self):
        with temporary_directory() as directory, mock.patch('subprocess.Popen', side_effect=AssertionError('Model launch forbidden')):
            root = Path(directory)
            registration = prepare(root, 93)
            self.assertEqual(len(registration['authoring']), 24)
            with self.assertRaises(GateError):
                prepare(root, 94)

    def test_approval_exact_freeze_and_campaign_required(self):
        with temporary_directory() as directory:
            root = Path(directory)
            dump(root / 'freeze.json', {'source': 'a'})
            approval = {'status': 'APPROVED_FOR_EXECUTION', 'freeze_sha256': digest(root / 'freeze.json'),
                        'campaigns': ['routing'], 'approved_by': 'parent', 'approved_at_utc': '2026-11-05T00:00:00Z'}
            dump(root / 'approval.json', approval)
            approval_gate(root / 'freeze.json', root / 'approval.json', 'routing')
            with self.assertRaises(GateError):
                approval_gate(root / 'freeze.json', root / 'approval.json', 'authoring')
            dump(root / 'freeze.json', {'source': 'b'})
            with self.assertRaises(GateError):
                approval_gate(root / 'freeze.json', root / 'approval.json', 'routing')

    def test_live_entrypoint_rejects_missing_authority_before_any_subprocess(self):
        with temporary_directory() as directory, mock.patch('subprocess.Popen', side_effect=AssertionError('No subprocess authorized')):
            root = Path(directory)
            dump(root / 'freeze.private.json', {})
            dump(root / 'registration.private.json', {})
            dump(root / 'approval.json', {'status':'NOT_APPROVED'})
            with self.assertRaises(GateError):
                execute(root, 'authoring', root / 'approval.json')

    def test_frozen_snapshot_and_protected_inputs_reject_mutation(self):
        with temporary_directory() as directory:
            root = Path(directory)
            dump(root / 'registration.private.json', {})
            config=root/'config.toml';config.write_text('model = "gpt-6.1-sol"\nmodel_reasoning_effort = "medium"\n')
            parent=root/'parent.json';dump(parent,{'source':'frozen'})
            snapshot=root/'frozen/candidate';snapshot.mkdir(parents=True);(snapshot/'SKILL.md').write_text('original')
            hashes=inventory(snapshot)
            record={'registration_sha256':digest(root/'registration.private.json'),
                    'config_path':str(config),'config_sha256':digest(config),
                    'ambient_path_sha256':hashlib.sha256(os.environ.get('PATH','').encode()).hexdigest(),
                    'parent_source_freeze':{'path':str(parent),'sha256':digest(parent)},
                    'sources':{'candidate':{'source':str(snapshot),'files':hashes}}}
            (snapshot/'SKILL.md').write_text('mutation')
            with self.assertRaisesRegex(GateError,'Frozen snapshot drift'):
                verify_frozen(root,record,{})
            project=root/'project';(project/'.evaluation/checks').mkdir(parents=True)
            (project/'.evaluation/BRIEF.md').write_text('approved')
            before=protected_inventory(project)
            (project/'.evaluation/checks/observations.json').write_text('{}')
            (project/'notes.md').write_text('own observations')
            self.assertEqual(before,protected_inventory(project))
            (project/'.evaluation/BRIEF.md').write_text('changed')
            self.assertNotEqual(before,protected_inventory(project))

    def test_config_drift_and_api_key_removal(self):
        with temporary_directory() as directory:
            config = Path(directory) / 'config.toml'
            config.write_text('model = "gpt-6.1-sol"\nmodel_reasoning_effort = "medium"\n')
            self.assertEqual(configured_identity(config)['model'], 'gpt-6.1-sol')
            config.write_text('model = "another-model"\nmodel_reasoning_effort = "medium"\n')
            with self.assertRaises(GateError):
                configured_identity(config)
        with mock.patch.dict(os.environ, {'OPENAI_API_KEY': 'synthetic-test-only', 'CODEX_API_KEY': 'synthetic-test-only'}):
            self.assertNotIn('OPENAI_API_KEY', clean_env())
            self.assertNotIn('CODEX_API_KEY', clean_env())

    def test_copy_integrity_no_overwrite_and_path_escape(self):
        with temporary_directory() as directory:
            root = Path(directory)
            source = root / 'source';source.mkdir();(source / 'original.txt').write_text('owned')
            manifest = checked_copy(source, root / 'copy')
            self.assertEqual(manifest, inventory(root / 'copy'))
            with self.assertRaises(GateError):
                checked_copy(source, root / 'copy')
            with self.assertRaises(GateError):
                checked_copy(source, root / 'escaped-copy', ['../outside'])

    def test_preservation_lock_survives_json_and_detects_exact_changes(self):
        fixture = HERE / 'inputs/preservation'
        locks = preservation_locks(fixture)
        self.assertEqual(locks, json.loads(json.dumps(locks)))
        with temporary_directory() as directory:
            root = Path(directory) / 'site';checked_copy(fixture, root)
            original = root / 'index.html'
            original.write_text(original.read_text(encoding='utf-8').replace('Seçimle devam et', 'Özete git'), encoding='utf-8')
            self.assertEqual(locks, preservation_locks(root))
            original.write_text(original.read_text(encoding='utf-8').replace('İZ / ATÖLYE', 'CHANGED'), encoding='utf-8')
            self.assertNotEqual(locks, preservation_locks(root))

    def test_real_command_output_not_catalog_or_echo_establishes_body_observation(self):
        body = '---\nname: 10k-websites\ndescription: metadata only\n---\n# Title\n' + '\n'.join('Body source line ' + str(i) + ' contains the actual detailed semantics of the selected workflow.' for i in range(5))
        command = {'command': 'Get-Content .agents/skills/10k-websites/SKILL.md -Raw', 'exit_code': 0, 'aggregated_output': body}
        self.assertTrue(body_read_observations([command], body)[0]['full_body_output_observed'])
        for output in ('10k-websites/SKILL.md', '---\nname: 10k-websites\ndescription: metadata only\n---', ''):
            self.assertEqual(body_read_observations([{**command, 'aggregated_output': output}], body), [])
        self.assertEqual(body_read_observations([{**command, 'command': 'echo 10k-websites/SKILL.md'}], body), [])
        self.assertEqual(body_read_observations([{**command, 'exit_code': 1}], body), [])

    def test_trace_parsing_and_quota_not_confused_by_task_output(self):
        stream = '\n'.join(json.dumps(e) for e in [
            {'type':'item.completed','item':{'type':'command_execution','command':'read sample','exit_code':0,'aggregated_output':'429 is sample data'}},
            {'type':'item.completed','item':{'type':'agent_message','text':'{"decision":"inactive","reason":"server task","selected_mode":null}'}},
            {'type':'turn.completed','usage':{'input_tokens':21,'cached_input_tokens':5,'output_tokens':9}}])
        parsed = parse_trace(stream + '\nnot-json')
        self.assertTrue(parsed['turn_completed']);self.assertEqual(parsed['malformed_lines'],1)
        self.assertEqual(parsed['usage']['cached_input_tokens'],5)
        self.assertEqual(decision_from_message(parsed['final_message'])['decision'],'inactive')
        self.assertFalse(quota_observed(stream,''))
        self.assertTrue(quota_observed(json.dumps({'type':'error','message':'usage_limit_reached'}),''))
        self.assertTrue(quota_observed('', 'status: 429 Too Many Requests'))
        self.assertIsNone(decision_from_message('not JSON'))

    def test_raw_capture_uses_owned_python_process_not_codex(self):
        with temporary_directory() as directory:
            root = Path(directory)
            code = 'import json;print(json.dumps({"type":"turn.completed","usage":{"input_tokens":3,"output_tokens":2}}))'
            result, parsed = run_native([sys.executable,'-c',code], 'synthetic stdin', root, root / 'raw', 10)
            self.assertTrue(result['normal_exit']);self.assertEqual(result['usage']['output_tokens'],2)
            before = digest(root / 'raw/stdout.jsonl')
            with self.assertRaises(FileExistsError):
                run_native([sys.executable,'-c',code], 'same', root, root / 'raw', 10)
            self.assertEqual(before,digest(root / 'raw/stdout.jsonl'))

    def test_timeout_retains_partial_raw_without_quality_retry(self):
        with temporary_directory() as directory:
            root=Path(directory)
            code='import time,json;print(json.dumps({"type":"item.started","item":{"type":"command_execution"}}),flush=True);time.sleep(10)'
            result,_=run_native([sys.executable,'-c',code],'fixture',root,root/'raw',2)
            self.assertTrue(result['timed_out'])
            self.assertFalse(result['normal_exit'])
            self.assertIsNone(result['termination_error'])
            self.assertIsNone(result['transport_error'])
            self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')
            self.assertIn('item.started',(root/'raw/stdout.jsonl').read_text())

    def test_quota_provenance_rejects_incidental_references(self):
        diagnostics = [ANALYTICS_WARNING,
            'DEBUG validator: expected code: rate_limit_exceeded; observed invalid_request_error',
            'WARN schema: enum ["usage_limit_reached", "429 Too Many Requests"]',
            'Example: status: 429 Too Many Requests',
            'The documentation quotes "rate_limit_exceeded".',
            'WARN validator: {"error":{"code":"rate_limit_exceeded"}}',
            'validation dump:\n{"error":{"code":"rate_limit_exceeded"}}\nend dump',
        ]
        for diagnostic in diagnostics:
            with self.subTest(diagnostic=diagnostic):
                self.assertEqual(quota_evidence('', diagnostic), [])
        for event in [
            {'type':'error','code':'invalid_request_error',
             'message':'{"error":{"code":"rate_limit_exceeded"}} is a schema example, not a provider denial'},
            {'type':'error','message':'Example: status: 429 Too Many Requests',
             'metadata':{'code':'usage_limit_reached','status':429}},
            {'type':'turn.failed','error':{'code':'invalid_request_error',
             'message':'Expected enum ["rate_limit_exceeded", "usage_limit_reached"]',
             'details':{'status_code':429}}},
            {'type':'item.completed','item':{'type':'command_execution',
             'aggregated_output':'Error: {"error":{"code":"rate_limit_exceeded"}}'}},
            {'type':'item.completed','item':{'type':'agent_message','text':'You have hit your usage limit'}},
        ]:
            with self.subTest(event=event):
                self.assertFalse(quota_observed(json.dumps(event), ''))
        self.assertFalse(quota_observed('',
            'Error: {"error":{"code":"rate_limit_exceeded"}} is a schema example, not a provider denial'))

    def test_quota_provenance_preserves_real_provider_forms_and_mixed_diagnostics(self):
        events = [
            {'type':'error','message':'usage_limit_reached'},
            {'type':'turn.failed','error':{'code':'rate_limit_exceeded'}},
            {'type':'error','error':{'type':'insufficient_quota'}},
            {'type':'error','status':429},
            {'type':'turn.failed','error':{'status_code':'429'}},
            {'type':'error','message':"You've hit your usage limit. Try again later."},
            {'type':'error','message':'Reconnecting... 1/5: stream disconnected before completion: rate_limit_exceeded'},
            {'type':'error','message':'Reconnecting... 2/5 (stream disconnected before completion: usage_limit_reached)'},
            {'type':'error','message':'Reconnecting... 2/5 (stream disconnected before completion: You have hit your usage limit. Try again later.)'},
        ]
        for event in events:
            with self.subTest(event=event):
                found=quota_evidence(json.dumps(event), ANALYTICS_WARNING)
                self.assertTrue(found)
                self.assertTrue(all(item['source']=='stdout_provider_error' for item in found))
        stderr_forms = ['rate_limit_exceeded', 'status: 429 Too Many Requests',
            'Error: {"error":{"code":"usage_limit_reached"}}',
            'Error: {\n  "error": {"status": 429}\n}',
            '{"error":{"code":"insufficient_quota"}}',
            'Reconnecting... 2/5: stream disconnected before completion: You have reached your usage limit.',
            'Reconnecting... 2/5 (stream disconnected before completion: usage_limit_reached)',
            '2026-11-13T01:00:00Z WARN transport::client: Error: HTTP 429 Too Many Requests']
        for diagnostic in stderr_forms:
            with self.subTest(diagnostic=diagnostic):
                self.assertTrue(quota_evidence('',diagnostic))
                # A multiline whole error envelope remains a causal envelope
                # only when whole; prefixed Error bodies retain that provenance.
                if not diagnostic.startswith('{'):
                    self.assertTrue(quota_evidence('',ANALYTICS_WARNING+'\n'+diagnostic))

    def test_terminal_error_precedence_and_incomplete_timeout_tail(self):
        for stream in [json.dumps({'type':'error','message':'model_not_found'}),
                       json.dumps({'type':'turn.failed','error':{'code':'rate_limit_exceeded'}}),
                       'invalid json\n', '[]\n', '{"type":"item.completed","item":null}\n']:
            with self.subTest(stream=stream):
                self.assertTrue(trace_terminal_failure(parse_trace(stream),True,1))
        for stream in ['', '{"type":"item.started"}\n', '{"type":"error",']:
            with self.subTest(stream=stream):
                self.assertFalse(trace_terminal_failure(parse_trace(stream),True,1))
                self.assertTrue(trace_terminal_failure(parse_trace(stream),False,0))

    def test_incidental_warning_does_not_drain_before_normal_completion(self):
        with temporary_directory() as directory:
            root=Path(directory)
            code=('import json,sys,time;print('+repr(ANALYTICS_WARNING)+',file=sys.stderr,flush=True);'
                  'time.sleep(.7);print(json.dumps({"type":"turn.completed","usage":{}}),flush=True)')
            result,_=run_native([sys.executable,'-c',code],'synthetic fixture',root,root/'raw',10)
            self.assertTrue(result['normal_exit']);self.assertFalse(result['quota_rejected'])
            self.assertEqual(result['termination_trigger']['reason'],'PROCESS_EXIT')
            self.assertTrue(result['termination_trigger_recorded'])
            self.assertEqual(result['termination_trigger_sha256'],digest(root/'raw/termination-trigger.json'))
            self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')

    def test_genuine_quota_break_records_provenance_before_owned_drain(self):
        with temporary_directory() as directory:
            root=Path(directory)
            code=('import json,time;print(json.dumps({"type":"error","error":{"code":"rate_limit_exceeded"}}),flush=True);time.sleep(10)')
            original_drain=OwnedJob.drain
            def observed_drain(job):
                trigger=load(root/'raw/termination-trigger.json')
                self.assertEqual(trigger['reason'],'QUOTA_EVIDENCE')
                self.assertTrue(trigger['quota_evidence'])
                return original_drain(job)
            with mock.patch.object(OwnedJob,'drain',observed_drain):
                result,_=run_native([sys.executable,'-c',code],'synthetic fixture',root,root/'raw',8)
            self.assertTrue(result['quota_rejected']);self.assertFalse(result['timed_out'])
            self.assertFalse(result['normal_exit']);self.assertTrue(result['transport_error'])
            self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')

    def test_complete_provider_error_at_deadline_drain_boundary_still_fails(self):
        for message,quota in [('model_not_found',False),('usage_limit_reached',True)]:
            with self.subTest(message=message),temporary_directory() as directory:
                root=Path(directory);original_drain=OwnedJob.drain
                def boundary_error(job):
                    # Deterministically deliver the last complete record after
                    # trigger capture, before draining the synthetic process.
                    self.assertEqual(load(root/'raw/termination-trigger.json')['reason'],'TIME_BUDGET_EXPIRED')
                    with (root/'raw/stdout.jsonl').open('ab') as stream:
                        stream.write((json.dumps({'type':'error','message':message})+'\n').encode())
                    return original_drain(job)
                with mock.patch.object(OwnedJob,'drain',boundary_error):
                    result,_=run_native([sys.executable,'-c','import time;time.sleep(10)'],
                                        'synthetic fixture',root,root/'raw',.6)
                self.assertTrue(result['timed_out']);self.assertTrue(result['transport_error'])
                self.assertEqual(result['quota_rejected'],quota)
                self.assertEqual(result['termination_trigger']['reason'],'TIME_BUDGET_EXPIRED')
                self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')

    def test_parenthesized_stderr_quota_stops_owned_process(self):
        with temporary_directory() as directory:
            root=Path(directory)
            message='Reconnecting... 2/5 (stream disconnected before completion: usage_limit_reached)'
            code='import sys,time;print('+repr(message)+',file=sys.stderr,flush=True);time.sleep(10)'
            result,_=run_native([sys.executable,'-c',code],'synthetic fixture',root,root/'raw',8)
            self.assertTrue(result['quota_rejected']);self.assertFalse(result['timed_out'])
            self.assertEqual(result['termination_trigger']['reason'],'QUOTA_EVIDENCE')
            self.assertEqual(result['quota_evidence'][0]['source'],'stderr_asserted_message')
            self.assertTrue(result['termination_trigger_recorded'])
            self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')

    def test_trigger_write_failure_cannot_prevent_cleanup_or_allow_continuation(self):
        with temporary_directory() as directory:
            root=Path(directory);original_dump=dump
            def fail_trigger(path,value,**kwargs):
                if Path(path).name=='termination-trigger.json':raise OSError('synthetic observation failure')
                return original_dump(path,value,**kwargs)
            with mock.patch('common.dump',side_effect=fail_trigger):
                result,_=run_native([sys.executable,'-c','import time;time.sleep(10)'],
                                    'synthetic fixture',root,root/'raw',.6)
            self.assertTrue(result['transport_error']);self.assertFalse(result['termination_trigger_recorded'])
            self.assertEqual(result['process_cleanup']['status'],'VERIFIED_EMPTY')

    def test_provider_failed_turn_nonzero_or_malformed_trace_stops_admission(self):
        cases = [
            'import json;print(json.dumps({"type":"turn.failed","error":{"message":"model_not_found"}}))',
            'raise SystemExit(7)',
            'import json;print("not json");print(json.dumps({"type":"turn.completed","usage":{}}))',
        ]
        for code in cases:
            with self.subTest(code=code),temporary_directory() as directory:
                root=Path(directory)
                result,_=run_native([sys.executable,'-c',code],'synthetic fixture',root,root/'raw',10)
                self.assertFalse(result['normal_exit']);self.assertTrue(result['transport_error'])
                self.assertFalse(result['quota_rejected']);self.assertIsNone(result['termination_error'])
                self.assertEqual(result['process_cleanup']['active_after_cleanup'],0)

    def test_normal_completion_drains_owned_descendant_before_return(self):
        with temporary_directory() as directory:
            root=Path(directory);marker=root/'child-survived.txt'
            child='import time;from pathlib import Path;time.sleep(2);Path('+repr(str(marker))+').write_text("leaked")'
            parent='import subprocess,sys,json;subprocess.Popen([sys.executable,"-c",'+repr(child)+']);print(json.dumps({"type":"turn.completed","usage":{}}))'
            result,_=run_native([sys.executable,'-c',parent],'synthetic fixture',root,root/'raw',10)
            self.assertTrue(result['normal_exit']);self.assertIsNone(result['termination_error'])
            self.assertGreater(result['process_cleanup']['active_before_cleanup'],0)
            self.assertEqual(result['process_cleanup']['active_after_cleanup'],0)
            import time
            time.sleep(2.1)
            self.assertFalse(marker.exists())

    def test_provider_error_never_launches_second_mocked_campaign_label(self):
        self.assert_campaign_stops_after_first_error(timed_out=False)

    def test_timeout_with_provider_or_trace_error_never_launches_second_label(self):
        self.assert_campaign_stops_after_first_error(timed_out=True)
        self.assert_campaign_stops_after_first_error(timed_out=True, malformed=1)

    def assert_campaign_stops_after_first_error(self, *, timed_out, malformed=0):
        with temporary_directory() as directory:
            root=Path(directory);dump(root/'freeze.private.json',{'frozen_cli':'SYNTHETIC-NOT-A-CLI','global_disabled_skill_paths':[]})
            runs=[{'label':name,'task':'framework','repetition':1} for name in ('A01','A02')]
            dump(root/'registration.private.json',{'authoring':runs})
            from campaign import project_inventory
            for run in runs:
                project=root/'projects/authoring'/run['label'];(project/'.evaluation').mkdir(parents=True)
                (project/'.evaluation/prompt.txt').write_text('synthetic fixture')
                (project/'index.html').write_text('<p>original synthetic fixture</p>')
            dump(root/'prepared-private.json',{'freeze_sha256':digest(root/'freeze.private.json'),
                 'project_starting_hashes':{'authoring':{run['label']:project_inventory(root/'projects/authoring'/run['label']) for run in runs}}})
            launches=[]
            def failed(args,prompt,cwd,raw,ceiling):
                disabled=[args[index+1] for index,value in enumerate(args[:-1]) if value=='--disable']
                self.assertEqual(disabled,['multi_agent','multi_agent_v2'])
                self.assertNotIn('--model',args);self.assertNotIn('-m',args)
                launches.append(Path(cwd).name);Path(raw).mkdir(parents=True)
                return {'timed_out':timed_out,'quota_rejected':False,'transport_error':None,'termination_error':None,
                        'normal_exit':False,'errors':[] if malformed else [{'type':'turn.failed'}],
                        'malformed_trace_lines':malformed,'complete_malformed_trace_lines':malformed},{'commands':[],'final_message':None}
            with mock.patch('campaign.approval_gate'),mock.patch('campaign.verify_frozen'),mock.patch('campaign.run_native',side_effect=failed),\
                 mock.patch('campaign.subprocess.run',return_value=subprocess.CompletedProcess([],0,b'Logged in using ChatGPT',b'')),\
                 contextlib.redirect_stdout(io.StringIO()):
                execute(root,'authoring',root/'NO-ACTUAL-APPROVAL')
            self.assertEqual(launches,['A01']);self.assertTrue((root/'STOP.json').is_file())
            self.assertTrue((root/'raw/authoring/A01/result.private.json').is_file())
            self.assertFalse((root/'raw/authoring/A02').exists())

    def test_admission_drift_is_retained_and_cannot_resume_after_silent_restore(self):
        with temporary_directory() as directory:
            root=Path(directory);dump(root/'freeze.private.json',{});dump(root/'registration.private.json',{})
            with mock.patch('campaign.approval_gate'),mock.patch('campaign.verify_frozen',side_effect=GateError('synthetic tool drift')),\
                 mock.patch('campaign.run_native',side_effect=AssertionError('No model process permitted')):
                with self.assertRaisesRegex(GateError,'synthetic tool drift'):execute(root,'routing',root/'NO-APPROVAL')
            before=digest(root/'STOP.json')
            with mock.patch('campaign.approval_gate'),mock.patch('campaign.verify_frozen',side_effect=AssertionError('Stopped before re-admission')):
                with self.assertRaisesRegex(GateError,'Campaign stopped'):execute(root,'routing',root/'NO-APPROVAL')
            self.assertEqual(digest(root/'STOP.json'),before)

    def test_clean_timeout_stops_authoring_and_routing_after_persisting_result(self):
        for kind in ('authoring','routing'):
            with self.subTest(campaign=kind):
                self.assert_prospective_timeout_policy(kind)

    def test_normal_non_timeout_continues_authoring_and_routing(self):
        for kind in ('authoring','routing'):
            with self.subTest(campaign=kind):
                self.assert_prospective_timeout_policy(kind,timed_out=False,normal=True,reason=None)

    def test_timeout_retains_existing_failure_reason_priorities(self):
        cases=[({'quota':True,'provider_error':True},'QUOTA_REJECTION'),
               ({'violate':True,'provider_error':True},'PROTECTED_INPUT_CHANGED'),
               ({'termination':'synthetic unverified cleanup','provider_error':True},'TREE_TERMINATION_UNCONFIRMED'),
               ({'provider_error':True},'PROVIDER_OR_TRACE_TERMINAL_FAILURE'),
               ({'malformed':1},'PROVIDER_OR_TRACE_TERMINAL_FAILURE'),
               ({'transport':'synthetic transport error'},'PROVIDER_OR_TRACE_TERMINAL_FAILURE')]
        for options,reason in cases:
            with self.subTest(reason=reason,options=options):
                self.assert_prospective_timeout_policy('authoring',reason=reason,**options)

    def assert_prospective_timeout_policy(self,kind,*,timed_out=True,normal=False,quota=False,
                                         provider_error=False,malformed=0,transport=None,
                                         termination=None,violate=False,reason='TIME_BUDGET_EXPIRED'):
        with temporary_directory() as directory:
            root=Path(directory)
            dump(root/'freeze.private.json',{'frozen_cli':'SYNTHETIC-NOT-A-CLI','global_disabled_skill_paths':[]})
            labels=['A01','A02'] if kind=='authoring' else ['R01','R02']
            runs=[{'label':label,'task':'framework','repetition':1,'case_id':'H01'} for label in labels]
            dump(root/'registration.private.json',{kind:runs})
            from campaign import project_inventory
            for row in runs:
                project=root/'projects'/kind/row['label'];(project/'.evaluation').mkdir(parents=True)
                (project/'.evaluation/prompt.txt').write_text('synthetic fixture')
                (project/'.evaluation/BRIEF.md').write_text('protected synthetic brief')
                (project/'index.html').write_text('<p>unchanged synthetic starter</p>')
                skill=project/'.agents/skills/10k-websites/SKILL.md';skill.parent.mkdir(parents=True)
                skill.write_text('# Synthetic fixture\nNo actual specialist or model is invoked.\n')
            dump(root/'prepared-private.json',{'freeze_sha256':digest(root/'freeze.private.json'),
                'project_starting_hashes':{kind:{row['label']:project_inventory(root/'projects'/kind/row['label']) for row in runs}}})
            launches=[]
            errors=[{'type':'error','message':'synthetic provider failure'}] if provider_error else []
            def observed(args,prompt,cwd,raw,ceiling):
                self.assertEqual(ceiling,900 if kind=='authoring' else 150)
                self.assertNotIn('--model',args);self.assertNotIn('-m',args)
                launches.append(Path(cwd).name);Path(raw).mkdir(parents=True)
                if violate:(Path(cwd)/'.evaluation/BRIEF.md').write_text('synthetic forbidden change')
                return {'timed_out':timed_out,'normal_exit':normal,'quota_rejected':quota,
                    'transport_error':transport,'termination_error':termination,'errors':errors,
                    'malformed_trace_lines':malformed,'complete_malformed_trace_lines':malformed}, {'commands':[],'final_message':None}
            with mock.patch('campaign.approval_gate'),mock.patch('campaign.verify_frozen'),\
                 mock.patch('campaign.run_native',side_effect=observed),\
                 mock.patch('campaign.subprocess.run',return_value=subprocess.CompletedProcess([],0,b'Logged in using ChatGPT',b'')),\
                 contextlib.redirect_stdout(io.StringIO()):
                execute(root,kind,root/'NO-ACTUAL-APPROVAL')
            result_path=root/'raw'/kind/labels[0]/'result.private.json'
            self.assertTrue(result_path.is_file())
            result=load(result_path)
            self.assertEqual(result['timed_out'],timed_out);self.assertEqual(result['errors'],errors)
            self.assertEqual(result['transport_error'],transport)
            self.assertEqual(result['termination_error'],termination)
            self.assertEqual(result['quota_rejected'],quota)
            if reason is None:
                self.assertEqual(launches,labels);self.assertFalse((root/'STOP.json').exists())
                self.assertTrue((root/'raw'/kind/labels[1]/'result.private.json').is_file())
            else:
                self.assertEqual(launches,labels[:1]);self.assertEqual(load(root/'STOP.json')['reason'],reason)
                self.assertFalse((root/'raw'/kind/labels[1]).exists())
                before={path:digest(path) for path in [root/'STOP.json',result_path]}
                with mock.patch('campaign.approval_gate'),\
                     mock.patch('campaign.verify_frozen',side_effect=AssertionError('Stopped before re-admission')),\
                     mock.patch('campaign.run_native',side_effect=AssertionError('Stopped before any retry')):
                    with self.assertRaisesRegex(GateError,'Campaign stopped'):
                        execute(root,kind,root/'NO-ACTUAL-APPROVAL')
                self.assertEqual(before,{path:digest(path) for path in before})

    def test_offline_routing_analysis_keeps_missingness_and_asymmetric_reads_separate(self):
        spec=importlib.util.spec_from_file_location('routing_analysis',ROUTING/'analyze.py')
        module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
        cases=load(ROUTING/'prompts.json')['cases']
        oracle={c['id']:c for c in load(ROUTING/'oracle.private.json')['cases']}
        runs=plan_routing(cases,101)
        with temporary_directory() as directory:
            root=Path(directory)
            checked_copy(ROUTING,root/'frozen/routing',['prompts.json','oracle.private.json'])
            dump(root/'registration.private.json',{'routing':runs})
            dump(root/'freeze.private.json',{'registration_sha256':digest(root/'registration.private.json'),
                 'sources':{'routing':{'files':{'oracle.private.json':digest(root/'frozen/routing/oracle.private.json')}}}})
            for run in runs:
                decision=oracle[run['case_id']]['admissible_decisions'][0]
                if run['case_id']=='H01' and run['version']=='baseline':
                    continue  # Missing must not become a false negative or correct negative.
                if run['case_id']=='H09' and run['version']=='baseline':decision='activate'
                if run['case_id']=='H05' and run['version']=='candidate':decision='inactive'
                dump(root/'raw/routing'/run['label']/'result.private.json',{
                     'normal_exit':True,'decision':{'decision':decision,'reason':'synthetic scoring fixture'},
                     'body_read_observed':run['case_id']=='H09', 'full_body_output_observed':run['case_id']=='H09',
                     'elapsed_seconds':2 if run['version']=='candidate' else 1,'usage':{'input_tokens':5,'output_tokens':2}})
            module.analyze(root,root/'analysis.json')
            result=load(root/'analysis.json')
            self.assertEqual(result['summary']['baseline']['missing_or_inconclusive'],1)
            self.assertEqual(result['summary']['baseline']['false_negatives_among_observed_clear_positives'],0)
            self.assertEqual(result['summary']['baseline']['false_activations_among_observed_clear_negatives'],1)
            self.assertEqual(result['summary']['candidate']['false_negatives_among_observed_clear_positives'],1)
            self.assertEqual(result['summary']['candidate']['full_body_outputs_observed_on_clear_negatives'],1)
            self.assertFalse(next(p for p in result['pairs'] if p['case_id']=='H01')['both_observed'])


if __name__ == '__main__':
    unittest.main()
