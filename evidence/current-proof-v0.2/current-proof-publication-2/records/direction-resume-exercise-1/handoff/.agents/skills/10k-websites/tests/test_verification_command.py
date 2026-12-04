import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import shutil
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import environment
import verify


class VerificationCommandTests(unittest.TestCase):
    def test_actual_node_skipped_required_test_is_partial_for_tap_and_spec(self):
        node = shutil.which('node')
        if not node:
            self.skipTest('Node is unavailable for actual required gate integration')
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = Path(temp)
            script = root / 'required.test.mjs'
            script.write_text("import test from 'node:test'; test.skip('required behavior', () => {});\n", encoding='utf-8')
            for kind in ['skip', 'todo']:
                script.write_text("import test from 'node:test'; test." + kind + "('required behavior');\n", encoding='utf-8')
                for reporter in ['tap', 'spec']:
                    record = verify.run_command('node-' + reporter + '-' + kind, [node, '--test', '--test-reporter=' + reporter, str(script)], root, root)
                    self.assertEqual(record['exit_code'], 0)
                    self.assertEqual(record['status'], 'PARTIAL')
                    self.assertEqual(record['skipped'] if kind == 'skip' else record['todo'], 1)
                    self.assertEqual(record['node_reported_tests'], 1)
                    self.assertEqual(record['node_reported_passed'], 0)

    def test_node_missing_or_zero_test_summary_is_not_full_pass(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = Path(temp)
            for output in ['# tests 0\\n# skipped 0', 'no execution summary']:
                completed = __import__('subprocess').CompletedProcess([], 0, stdout=output.replace('\\n', '\n').encode())
                with patch.object(verify.subprocess, 'run', return_value=completed):
                    record = verify.run_command('empty', ['node', '--test', 'empty.test.mjs'], root, root)
                self.assertEqual(record['status'], 'PARTIAL')

    def test_scope_aggregation_keeps_missing_and_skipped_distinct(self):
        self.assertEqual(verify.aggregate([{'status': 'PASS'}, {'status': 'UNAVAILABLE'}]), 'PARTIAL')
        self.assertEqual(verify.aggregate([{'status': 'PASS'}, {'status': 'PARTIAL'}]), 'PARTIAL')
        self.assertEqual(verify.aggregate([{'status': 'FAIL'}, {'status': 'UNAVAILABLE'}]), 'FAIL')
        self.assertEqual(verify.aggregate([]), 'NOT_REQUESTED')

    def test_reported_skip_is_not_a_full_pass(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = Path(temp)
            record = verify.run_command('skip', [sys.executable, '-c', 'print("OK (skipped=1)")'], root, root)
            self.assertEqual(record['status'], 'PARTIAL')
            self.assertEqual(record['skipped'], 1)
            self.assertEqual(record['log_sha256'], verify.sha(root / 'skip.log'))

    def test_archive_integrity_checks_real_bytes_and_refuses_escape(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = Path(temp)
            archive = root / 'evidence/case'
            archive.mkdir(parents=True)
            payload = archive / 'screen.png'
            payload.write_bytes(b'captured bytes')
            manifest = archive / 'final-manifest.json'
            data = {'files': {'screen.png': {'sha256': hashlib.sha256(payload.read_bytes()).hexdigest(), 'bytes': payload.stat().st_size}}}
            manifest.write_text(json.dumps(data), encoding='utf-8')
            self.assertEqual(verify.archive_checks(root)['status'], 'PASS')
            payload.write_bytes(b'changed bytes')
            self.assertEqual(verify.archive_checks(root)['status'], 'FAIL')
            data['files'] = {'../outside': {'sha256': 'a' * 64, 'bytes': 1}}
            manifest.write_text(json.dumps(data), encoding='utf-8')
            self.assertEqual(verify.archive_checks(root)['status'], 'FAIL')

    def test_missing_browser_is_discovery_unavailable_not_executed(self):
        with patch.object(environment, 'version', return_value='v24.0.0'):
            report = environment.discover(node=sys.executable, playwright='/missing/package', executable='/missing/browser')
            self.assertFalse(report['browser']['available'])
            self.assertEqual(report['browser']['status'], 'UNAVAILABLE')
            self.assertTrue(report['discovery_only'])
            self.assertFalse(report['automatic_installation'])

    def test_portable_assertions_have_only_recorded_import_rewrite(self):
        root = Path(__file__).resolve().parents[1]
        provenance = json.loads((root / 'tests/portable/provenance.json').read_text(encoding='utf-8'))
        derived = (root / provenance['derived']).read_bytes()
        self.assertEqual(hashlib.sha256(derived).hexdigest(), provenance['derived_sha256'])
        change = provenance['transformation']
        text = derived.decode('utf-8')
        self.assertEqual(text.count(change['to']), change['occurrences'])
        restored = text.replace(change['to'], change['from']).encode()
        self.assertEqual(hashlib.sha256(restored).hexdigest(), provenance['source_sha256'])
        self.assertFalse(provenance['test_assertions_changed'])


if __name__ == '__main__':
    unittest.main()
