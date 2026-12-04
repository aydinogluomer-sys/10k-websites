import contextlib
import copy
import hashlib
import io
import json
import os
from pathlib import Path
import struct
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import quality


def fixture():
    return {"schema_version": 1,
            "capture": {"viewport": {"width": 1440, "height": 900}, "dpr": 1,
                        "browser": "Chromium/test", "fonts_hash": "fixture-fonts", "state": "settled", "reduced_motion": False},
            "approval": {"status": "approved", "by": "test-owner", "source": "synthetic-test", "version": "1"},
            "sections": ["hero", "proof", "footer"], "text": {"hero": "Precision", "footer": "Contact"},
            "tokens": {"brand": "#ffffff"}, "assets": {"product": {"sha256": "a" * 64}},
            "geometry": {"hero": {"x": 0, "y": 0, "width": 1440, "height": 720}},
            "motion": {"scene": {"phase": "hold"}}, "interactions": {"cta": {"works": True}},
            "tolerances": {"geometry": 1}}


class QualityTests(unittest.TestCase):
    def setUp(self):
        self.base = fixture()
        self.candidate = copy.deepcopy(self.base)
        self.candidate["approval"] = {"status": "candidate"}

    def test_equal_domains_pass_without_approving_candidate(self):
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "PASS")
        self.assertEqual(self.candidate["approval"], {"status": "candidate"})

    def test_footer_removal_is_regression(self):
        self.candidate["sections"].remove("footer")
        result = quality.compare(self.base, self.candidate)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["differences"][0]["key"], "sections.footer")

    def test_section_reorder_is_regression(self):
        self.candidate["sections"] = ["proof", "hero", "footer"]
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_footer_copy_mutation_is_regression(self):
        self.candidate["text"]["footer"] = "Rewritten without request"
        self.assertEqual(quality.compare(self.base, self.candidate)["differences"][0]["key"], "text.footer")

    def test_product_hash_change_is_regression(self):
        self.candidate["assets"]["product"]["sha256"] = "b" * 64
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_authorized_hero_cannot_cover_footer(self):
        self.candidate["text"].update(hero="New precision", footer="Different footer")
        permission = {"text.hero": {"by": "owner", "source": "request-2", "reason": "Revise hero"}}
        result = quality.compare(self.base, self.candidate, permission)
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual({d["key"]: d["authorized"] for d in result["differences"]},
                         {"text.footer": False, "text.hero": True})

    def test_exact_authorized_change_passes(self):
        self.candidate["text"]["hero"] = "New precision"
        permission = {"text.hero": {"by": "owner", "source": "request-2", "reason": "Revise hero"}}
        self.assertEqual(quality.compare(self.base, self.candidate, permission)["status"], "PASS")

    def test_wildcard_authorization_rejected(self):
        with self.assertRaises(quality.ContractError):
            quality.compare(self.base, self.candidate, {"text.*": {"by": "x", "source": "x", "reason": "x"}})

    def test_capture_environment_change_is_inconclusive(self):
        for field, value in (("browser", "other"), ("fonts_hash", "other"), ("reduced_motion", True), ("dpr", 2)):
            candidate = copy.deepcopy(self.candidate)
            candidate["capture"][field] = value
            self.assertEqual(quality.compare(self.base, candidate)["status"], "INCONCLUSIVE")

    def test_unapproved_baseline_fails(self):
        self.base["approval"] = {"status": "candidate"}
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_deployed_reference_is_comparable_but_drift_still_fails(self):
        self.base["approval"]["status"] = "deployed"
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "PASS")
        self.candidate["text"]["footer"] = "Unauthorized deployment drift"
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_approval_metadata_required(self):
        del self.base["approval"]["source"]
        with self.assertRaises(quality.ContractError):
            quality.snapshot(self.base)

    def test_geometry_tolerance_is_predeclared(self):
        self.candidate["geometry"]["hero"]["height"] += 0.75
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "PASS")
        self.candidate["geometry"]["hero"]["height"] += 1
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")
        self.candidate["tolerances"]["geometry"] = 100
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_lock_metadata_cannot_drift_silently(self):
        lock = {"id": "footer", "description": "Keep footer", "by": "owner", "source": "request", "version": "1",
                "allowed": ["none"], "forbidden": ["copy"], "dependencies": ["text.footer"], "verification": "snapshot"}
        self.base["locks"] = [lock]
        self.candidate["locks"] = [dict(lock, version="2")]
        self.assertEqual(quality.compare(self.base, self.candidate)["differences"][0]["key"], "locks.footer")

    def test_duplicate_sections_and_nonfinite_geometry_rejected(self):
        for mutate in (lambda s: s["sections"].append("hero"), lambda s: s["geometry"]["hero"].update(x=float("nan"))):
            data = copy.deepcopy(self.base)
            mutate(data)
            with self.assertRaises(quality.ContractError):
                quality.snapshot(data)

    def test_absent_key_differs_from_explicit_null(self):
        self.base["interactions"]["optional"] = None
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_boolean_does_not_compare_equal_to_number(self):
        self.base["interactions"]["cta"] = {"works": 1}
        self.assertEqual(quality.compare(self.base, self.candidate)["status"], "FAIL")

    def test_malformed_empty_change_list_rejected(self):
        with self.assertRaises(quality.ContractError):
            quality.compare(self.base, self.candidate, [])

    def test_dependency_closure_and_cycles(self):
        data = {"schema_version": 1, "nodes": {"master": {"depends_on": []}, "crop": {"depends_on": ["master", "scene"]},
                "scene": {"depends_on": ["crop"]}, "footer": {"depends_on": []}}}
        result = quality.affected(data, ["master"])
        self.assertEqual(result["affected"], ["crop", "master", "scene"])
        self.assertEqual(result["cycle_nodes"], ["crop", "scene"])

    def test_unknown_dependency_and_changed_node_rejected(self):
        with self.assertRaises(quality.ContractError):
            quality.affected({"schema_version": 1, "nodes": {"a": {"depends_on": ["absent"]}}}, ["a"])
        with self.assertRaises(quality.ContractError):
            quality.affected({"schema_version": 1, "nodes": {"a": {"depends_on": []}}}, ["absent"])

    def test_asset_hash_dimensions_and_path_escape(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True) as tmp:
            root = Path(tmp)
            image = root / "product.png"
            image.write_bytes(b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", 8, 6) + b"\x08\x06\x00\x00\x00")
            asset = {"id": "product", "path": "product.png", "sha256": quality.sha256_file(image), "media_type": "image/png",
                     "width": 8, "height": 6, "provenance": {"source": "synthetic", "rights": "original fixture"}, "status": "accepted", "parents": []}
            manifest = {"schema_version": 1, "assets": [asset]}
            self.assertEqual(quality.inspect_assets(manifest, root)["status"], "PASS")
            asset["sha256"] = "0" * 64
            self.assertEqual(quality.inspect_assets(manifest, root)["status"], "FAIL")
            asset["sha256"] = quality.sha256_file(image)
            asset["width"] = 9
            self.assertEqual(quality.inspect_assets(manifest, root)["status"], "FAIL")
            asset["path"] = "../outside.png"
            with self.assertRaises(quality.ContractError):
                quality.inspect_assets(manifest, root)

    def test_unsupported_video_dimensions_are_inconclusive(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True) as tmp:
            root = Path(tmp)
            path = root / "film.mp4"
            path.write_bytes(b"synthetic byte identity fixture, not decodable video")
            manifest = {"schema_version": 1, "assets": [{"id": "film", "path": "film.mp4", "sha256": quality.sha256_file(path),
                        "media_type": "video/mp4", "width": 100, "height": 100, "provenance": {"source": "synthetic", "rights": "fixture"},
                        "status": "proposed", "parents": []}]}
            result = quality.inspect_assets(manifest, root)
            self.assertEqual(result["status"], "INCONCLUSIVE")
            self.assertTrue(result["unverified"])

    def test_malformed_json_cli_returns_inconclusive_and_hash(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True) as tmp:
            path = Path(tmp) / "bad.json"
            path.write_text('{"sections":[],"sections":[]}', encoding="utf-8")
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                code = quality.main(["validate", "snapshot", str(path)])
            result = json.loads(output.getvalue())
            self.assertEqual(code, 2)
            self.assertEqual(result["status"], "INCONCLUSIVE")
            self.assertIn(str(path.resolve()), result["input_sha256"])

    def test_creative_contract_rejects_empty_acceptance_and_duplicate_ids(self):
        data = {"schema_version": 1, "brand_premise": "Precision", "target_visitor": "Buyer", "desired_action": "Enquire",
                "mode": "cinematic", "dials": dict(experimentation=5, motion=6, density=3, performance=8),
                "sections": [{key: "hero" if key == "id" else "specific" for key in ("id", "purpose", "visitor_question", "evidence", "hierarchy", "asset", "action")}],
                "design": {key: "specific" for key in ("typography", "palette", "grid_spacing", "responsive", "motion", "accessibility", "assets")},
                "acceptance": ["CTA visible"]}
        quality.creative(data)
        data["sections"].append(copy.deepcopy(data["sections"][0]))
        with self.assertRaises(quality.ContractError):
            quality.creative(data)
        data["sections"].pop()
        data["acceptance"] = []
        with self.assertRaises(quality.ContractError):
            quality.creative(data)

    def test_compare_cli_exit_codes(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True) as tmp:
            base, candidate = Path(tmp) / "base.json", Path(tmp) / "candidate.json"
            base.write_text(json.dumps(self.base), encoding="utf-8")
            for expected, change in ((0, None), (1, "copy"), (2, "capture")):
                data = copy.deepcopy(self.candidate)
                if change == "copy":
                    data["text"]["footer"] = "bad"
                elif change == "capture":
                    data["capture"]["state"] = "different"
                candidate.write_text(json.dumps(data), encoding="utf-8")
                with contextlib.redirect_stdout(io.StringIO()):
                    self.assertEqual(quality.main(["compare", str(base), str(candidate)]), expected)


if __name__ == "__main__":
    unittest.main()
