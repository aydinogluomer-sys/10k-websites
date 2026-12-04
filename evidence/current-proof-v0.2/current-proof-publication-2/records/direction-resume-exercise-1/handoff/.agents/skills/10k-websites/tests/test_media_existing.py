import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from media_existing import derive

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'Actual FFmpeg/ffprobe required for this media scope')
class ExistingMediaTests(unittest.TestCase):
    def source(self):return ROOT/'examples/runtime-demo/probe.mp4'

    def test_actual_local_derivative_decodes_and_master_identity_is_preserved(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            source=self.source();before=hashlib.sha256(source.read_bytes()).hexdigest();out=Path(temp)/'new'
            receipt=derive(source,out,'Original task-authored technical fixture',before)
            self.assertEqual(receipt['status'],'PROCESSED_REQUIRES_SEMANTIC_REVIEW')
            self.assertTrue(receipt['source_unchanged']);self.assertFalse(receipt['provider_called'])
            self.assertEqual(receipt['provider_charge'],'NOT_APPLICABLE_NO_PROVIDER_OPERATION')
            self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(),before)
            assets=json.loads((out/'assets.json').read_text(encoding='utf-8'))['assets']
            self.assertEqual(assets[1]['parents'],['master']);self.assertLessEqual(assets[1]['width'],640)
            self.assertTrue((out/'contact-sheet.png').is_file())
            self.assertEqual(assets[1]['continuity']['status'],'UNREVIEWED_SEMANTIC_IDENTITY')

    def test_failed_decode_and_fresh_retry_are_distinct_without_overwriting_receipts(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            root=Path(temp);bad=root/'bad.mp4';bad.write_bytes(b'not a movie');out=root/'failed'
            failed=derive(bad,out,'Original controlled failure fixture')
            self.assertEqual(failed['status'],'FAILED');self.assertTrue(failed['source_unchanged'])
            receipt=(out/'operation.json').read_bytes()
            with self.assertRaises(FileExistsError):derive(self.source(),out,'Original fixture')
            self.assertEqual((out/'operation.json').read_bytes(),receipt)
            retry=derive(self.source(),root/'retry','Original fixture')
            self.assertEqual(retry['status'],'PROCESSED_REQUIRES_SEMANTIC_REVIEW')

    def test_wrong_identity_and_nonvideo_inputs_cannot_start_processing(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            out=Path(temp)/'no-output'
            with self.assertRaises(ValueError):derive(self.source(),out,'Original fixture','0'*64)
            self.assertFalse(out.exists())
            with self.assertRaises(ValueError):derive(ROOT/'SKILL.md',out,'Not video')
            self.assertFalse(out.exists())

if __name__=='__main__':unittest.main()
