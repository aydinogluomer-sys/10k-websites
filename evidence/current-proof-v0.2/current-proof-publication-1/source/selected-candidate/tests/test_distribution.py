import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from distribution import DistributionError, distribution_files, inventory
from build_bundle import build


def fixture(parent):
    root = Path(parent) / 'skill'
    (root / 'assets').mkdir(parents=True)
    (root / 'SKILL.md').write_text('fixture\n', encoding='utf-8')
    (root / 'VERSION').write_text('0.2.0\n', encoding='utf-8')
    config = {'schema_version': 1, 'name': '10k-websites', 'max_files': 500,
              'max_file_bytes': 26214400, 'include_files': ['SKILL.md', 'VERSION', 'distribution.json'],
              'include_directories': ['assets'], 'excluded_directory_names': ['.git', '__pycache__', 'node_modules', 'dist'],
              'excluded_suffixes': ['.pyc', '.tmp'], 'archive_policy': 'fixture'}
    (root / 'distribution.json').write_text(json.dumps(config), encoding='utf-8')
    return root


class DistributionTests(unittest.TestCase):
    def test_clone_cache_and_export_select_identical_payload(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = fixture(temp)
            (root / 'assets/master.txt').write_bytes(b'canonical bytes\r\n')
            before = inventory(root)
            for directory in ['.git', 'outputs', 'docs/evidence', 'assets/__pycache__', 'assets/node_modules', 'assets/dist']:
                base = root / directory
                base.mkdir(parents=True, exist_ok=True)
                for number in range(35):
                    (base / str(number)).write_bytes(b'non-distribution')
            (root / 'assets/cache.pyc').write_bytes(b'cache')
            self.assertEqual(inventory(root), before)
            exported = Path(temp) / 'export'
            exported.mkdir()
            for name in before:
                target = exported / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes((root / name).read_bytes())
            self.assertEqual(inventory(exported), before)

    def test_real_payload_limit_and_path_escape_are_rejected(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = fixture(temp)
            for number in range(500):
                (root / 'assets' / str(number)).write_bytes(b'x')
            with self.assertRaisesRegex(DistributionError, '500'):
                distribution_files(root)
            config = json.loads((root / 'distribution.json').read_text())
            config['include_files'] = ['../outside']
            (root / 'distribution.json').write_text(json.dumps(config), encoding='utf-8')
            with self.assertRaisesRegex(DistributionError, 'escapes'):
                distribution_files(root)

    def test_bundle_is_deterministic_exact_and_never_overwrites(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = fixture(temp)
            before = inventory(root)
            first, second = Path(temp) / 'one.zip', Path(temp) / 'two.zip'
            a, b = build(root, first), build(root, second)
            self.assertEqual(a['sha256'], b['sha256'])
            self.assertEqual(inventory(root), before)
            with zipfile.ZipFile(first) as archive:
                data = json.loads(archive.read('10k-websites/BUNDLE-MANIFEST.json'))
                self.assertEqual(data['files'], before)
                for name, expected in before.items():
                    self.assertEqual(hashlib.sha256(archive.read('10k-websites/' + name)).hexdigest(), expected)
            original = first.read_bytes()
            with self.assertRaises(FileExistsError):
                build(root, first)
            self.assertEqual(first.read_bytes(), original)
            with self.assertRaisesRegex(ValueError, 'outside'):
                build(root, root / 'bad.zip')

    def test_bound_cannot_be_raised_by_manifest(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root = fixture(temp)
            config = json.loads((root / 'distribution.json').read_text())
            config['max_files'] = 1000
            (root / 'distribution.json').write_text(json.dumps(config), encoding='utf-8')
            with self.assertRaisesRegex(DistributionError, 'raise'):
                distribution_files(root)


if __name__ == '__main__':
    unittest.main()
