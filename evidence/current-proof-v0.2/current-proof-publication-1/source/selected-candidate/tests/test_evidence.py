import hashlib
import importlib.util
import os
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).parents[1] / 'scripts'))
spec = importlib.util.spec_from_file_location('check_evidence', Path(__file__).parents[1] / 'scripts/check_evidence.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class EvidenceFreshnessTests(unittest.TestCase):
    def test_changed_source_is_stale_and_unrelated_file_is_not(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = Path(temp)
            source = root / 'hero.js'
            source.write_text('approved input', encoding='utf-8')
            manifest = {'schema_version': 1, 'inputs': {'hero.js': hashlib.sha256(source.read_bytes()).hexdigest()}}
            self.assertEqual(module.check(manifest, root)['status'], 'PASS')
            (root / 'unrelated.txt').write_text('new', encoding='utf-8')
            self.assertEqual(module.check(manifest, root)['status'], 'PASS')
            source.write_text('new behavior', encoding='utf-8')
            report = module.check(manifest, root)
            self.assertEqual(report['freshness'], 'STALE')
            self.assertEqual(report['stale'][0]['path'], 'hero.js')
            source.unlink()
            self.assertEqual(module.check(manifest, root)['stale'][0]['reason'], 'missing input')

    def test_empty_invalid_or_escaping_manifest_rejected(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            for inputs in [{}, {'../outside': '0' * 64}, {'secret.txt': 'invalid'}]:
                with self.assertRaises(ValueError):
                    module.check({'schema_version': 1, 'inputs': inputs}, temp)


if __name__ == '__main__':
    unittest.main()
