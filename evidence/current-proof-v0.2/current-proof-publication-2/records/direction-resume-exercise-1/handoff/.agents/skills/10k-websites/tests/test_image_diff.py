import copy
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import image_diff
from quality import ContractError, sha256_file

try:
    from PIL import Image
except ImportError:
    Image = None


@unittest.skipIf(Image is None, "Pillow unavailable; image integration not verified")
class ImageDiffTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True)
        self.root = Path(self.temp.name)
        self.base, self.candidate = self.root / "base.png", self.root / "candidate.png"
        Image.new("RGBA", (10, 10), (10, 20, 30, 255)).save(self.base)
        Image.new("RGBA", (10, 10), (10, 20, 30, 255)).save(self.candidate)
        self.policy = {"schema_version": 1, "baseline_sha256": sha256_file(self.base), "pixel_threshold": 0, "max_changed_ratio": 0}

    def tearDown(self):
        self.temp.cleanup()

    def mutate(self, point=(2, 3), color=(255, 20, 30, 255)):
        with Image.open(self.candidate) as source:
            image = source.convert("RGBA")
        image.putpixel(point, color)
        image.save(self.candidate)
        image.close()

    def mask(self, rects):
        self.policy["masks"] = {"baseline_sha256": sha256_file(self.base),
                                "approval": {"status": "approved", "by": "fixture", "source": "synthetic", "version": "1"},
                                "rects": rects}

    def test_identical_capture_passes(self):
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "PASS")

    def test_single_changed_pixel_fails(self):
        self.mutate()
        result = image_diff.compare_images(self.base, self.candidate, self.policy)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["changed_pixels"], 1)
        self.assertEqual(result["changed_ratio"], .01)

    def test_declared_channel_and_ratio_tolerances(self):
        self.mutate(color=(12, 20, 30, 255))
        self.policy["pixel_threshold"] = 2
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "PASS")
        self.policy["pixel_threshold"] = 1
        self.policy["max_changed_ratio"] = .01
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "PASS")

    def test_alpha_changes_are_compared(self):
        self.mutate(color=(10, 20, 30, 0))
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "FAIL")

    def test_size_mismatch_fails(self):
        Image.new("RGBA", (11, 10)).save(self.candidate)
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "FAIL")

    def test_approved_mask_only_covers_declared_area(self):
        self.mask([dict(x=2, y=3, width=1, height=1)])
        self.mutate()
        result = image_diff.compare_images(self.base, self.candidate, self.policy)
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(result["compared_pixels"], 99)
        self.mutate((8, 8))
        self.assertEqual(image_diff.compare_images(self.base, self.candidate, self.policy)["status"], "FAIL")

    def test_full_mask_and_union_mask_rejected(self):
        for rects in ([dict(x=0, y=0, width=10, height=10)],
                      [dict(x=0, y=0, width=5, height=10), dict(x=5, y=0, width=5, height=10)]):
            self.mask(rects)
            with self.assertRaises(ContractError):
                image_diff.compare_images(self.base, self.candidate, self.policy)

    def test_candidate_hash_cannot_authorize_mask(self):
        self.mutate()
        self.mask([dict(x=2, y=3, width=1, height=1)])
        self.policy["masks"]["baseline_sha256"] = sha256_file(self.candidate)
        with self.assertRaises(ContractError):
            image_diff.compare_images(self.base, self.candidate, self.policy)

    def test_unapproved_mask_and_unknown_candidate_mask_rejected(self):
        self.mask([dict(x=2, y=3, width=1, height=1)])
        self.policy["masks"]["approval"] = {"status": "candidate"}
        with self.assertRaises(ContractError):
            image_diff.compare_images(self.base, self.candidate, self.policy)
        del self.policy["masks"]
        self.policy["candidate_masks"] = []
        with self.assertRaises(ContractError):
            image_diff.compare_images(self.base, self.candidate, self.policy)

    def test_invalid_ranges_nonfinite_and_outside_rect_rejected(self):
        for field, value in (("pixel_threshold", -1), ("pixel_threshold", 256), ("pixel_threshold", True),
                             ("max_changed_ratio", float("nan")), ("max_changed_ratio", 1.1)):
            policy = copy.deepcopy(self.policy)
            policy[field] = value
            with self.assertRaises(ContractError):
                image_diff.compare_images(self.base, self.candidate, policy)
        self.mask([dict(x=9, y=9, width=2, height=1)])
        with self.assertRaises(ContractError):
            image_diff.compare_images(self.base, self.candidate, self.policy)

    def test_not_png_and_corrupt_png_rejected(self):
        Image.new("RGB", (10, 10)).save(self.candidate, format="JPEG")
        with self.assertRaises(ContractError):
            image_diff.compare_images(self.base, self.candidate, self.policy)
        self.candidate.write_bytes(b"not a png")
        with self.assertRaises((ContractError, OSError)):
            image_diff.compare_images(self.base, self.candidate, self.policy)

    def test_cli_machine_report_and_exit_status(self):
        path = self.root / "policy.json"
        path.write_text(json.dumps(self.policy), encoding="utf-8")
        self.mutate()
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = image_diff.main([str(self.base), str(self.candidate), "--policy", str(path)])
        result = json.loads(output.getvalue())
        self.assertEqual(code, 1)
        self.assertEqual(len(result["input_sha256"]), 3)

    def test_corrupt_png_cli_keeps_machine_report(self):
        path = self.root / "policy.json"
        path.write_text(json.dumps(self.policy), encoding="utf-8")
        # Keep the PNG signature and corrupt the IHDR checksum.
        raw = bytearray(self.candidate.read_bytes())
        raw[29:33] = b"\x00\x00\x00\x00"
        self.candidate.write_bytes(raw)
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = image_diff.main([str(self.base), str(self.candidate), "--policy", str(path)])
        self.assertEqual(code, 2)
        self.assertEqual(json.loads(output.getvalue())["status"], "INCONCLUSIVE")


if __name__ == "__main__":
    unittest.main()
