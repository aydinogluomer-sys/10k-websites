import importlib.util
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('frame_review', Path(__file__).parents[1] / 'scripts/frame_review.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class FrameReviewTests(unittest.TestCase):
    def test_missing_input_rejected(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            with self.assertRaises(ValueError):
                module.review(Path(temp) / 'missing.mp4', Path(temp) / 'out')

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'existing FFmpeg required')
    def test_real_frames_and_half_speed_keep_master(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('CWE_TEST_TMP')) as temp:
            source, output = Path(temp) / 'synthetic clip.mp4', Path(temp) / 'frames'
            subprocess.run([shutil.which('ffmpeg'), '-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
                            'testsrc2=size=96x64:rate=10:duration=1', '-c:v', 'libx264', '-pix_fmt',
                            'yuv420p', str(source)], check=True, capture_output=True)
            before = module.digest(source)
            report = module.review(source, output, frames=4, width=96, half_speed=True)
            self.assertEqual(report['status'], 'EXTRACTED')
            self.assertEqual(len(report['frames']), 4)
            self.assertGreater(len({f['sha256'] for f in report['frames']}), 1)
            self.assertTrue((output / 'contact-sheet.png').is_file())
            self.assertTrue((output / 'half-speed-silent.mp4').is_file())
            self.assertEqual(module.digest(source), before)
            with self.assertRaises(FileExistsError):
                module.review(source, output, frames=4, width=96)


if __name__ == '__main__':
    unittest.main()

