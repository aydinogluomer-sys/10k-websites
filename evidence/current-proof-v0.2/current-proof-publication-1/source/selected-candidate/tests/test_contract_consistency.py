"""Draft2020-12 structural agreement plus explicitly separate semantic checks.

jsonschema is a development-only dependency. These tests intentionally show
where schema-only acceptance is weaker than the complete runtime contract.
"""
import copy
import json
from pathlib import Path
import sys
import unittest

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import quality
from test_asset_lineage import asset
from test_quality import fixture as snapshot_fixture


def creative_fixture(mode="cinematic"):
    return {"schema_version": 1, "brand_premise": "Repairable field equipment",
            "target_visitor": "Field operator", "desired_action": "Compare service options",
            "mode": mode, "dials": {"experimentation": 3, "motion": 2, "density": 5, "performance": 9},
            "sections": [{"id": "service", "purpose": "Explain service", "visitor_question": "Can I maintain it?",
                          "evidence": "Original service diagram", "hierarchy": "Diagram then detail",
                          "asset": "service.svg", "action": "Open service guide"}],
            "design": {key: "Brand-specific measured choice" for key in
                       ("typography", "palette", "grid_spacing", "responsive", "motion", "accessibility", "assets")},
            "acceptance": ["Service action is reachable at phone width"]}


class ContractConsistencyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schemas = {name: json.loads((ROOT / "contracts" / (name + ".schema.json")).read_text(encoding="utf-8"))
                       for name in ("assets", "creative", "snapshot")}
        for schema in cls.schemas.values():
            Draft202012Validator.check_schema(schema)
        cls.validators = {name: Draft202012Validator(schema) for name, schema in cls.schemas.items()}
        cls.runtime = {"assets": quality.assets_contract, "creative": quality.creative, "snapshot": quality.snapshot}

    def assert_both(self, name, data, expected):
        self.assertEqual(self.validators[name].is_valid(data), expected, (name, list(self.validators[name].iter_errors(data))))
        if expected:
            self.runtime[name](data)
        else:
            with self.assertRaises(quality.ContractError):
                self.runtime[name](data)

    def test_valid_contracts_and_all_backward_compatible_modes(self):
        self.assertEqual(set(self.schemas["creative"]["properties"]["mode"]["enum"]), set(quality.CREATIVE_MODES))
        self.assertIn("premium-business", quality.CREATIVE_MODES)
        for mode in quality.CREATIVE_MODES:
            with self.subTest(mode=mode):
                self.assert_both("creative", creative_fixture(mode), True)
        self.assert_both("assets", {"schema_version": 1, "assets": [asset("source"), asset("crop", ["source"])]}, True)
        self.assert_both("snapshot", snapshot_fixture(), True)

    def test_missing_required_unknown_fields_and_wrong_versions_agree(self):
        for name, valid in (("assets", {"schema_version": 1, "assets": [asset("source")]}),
                            ("creative", creative_fixture()), ("snapshot", snapshot_fixture())):
            for mutate in (lambda row: row.pop("schema_version"),
                           lambda row: row.update(schema_version=2),
                           lambda row: row.update(schema_version=True),
                           lambda row: row.update(unrecognized="not accepted")):
                with self.subTest(contract=name, mutate=mutate):
                    data = copy.deepcopy(valid)
                    mutate(data)
                    self.assert_both(name, data, False)

    def test_creative_structural_mutations_agree(self):
        for mutate in (lambda row: row.update(mode="not-a-mode"),
                       lambda row: row["dials"].update(motion=0),
                       lambda row: row["dials"].update(motion=11),
                       lambda row: row["dials"].update(motion=True),
                       lambda row: row.update(acceptance=[]),
                       lambda row: row.update(acceptance=["same", "same"]),
                       lambda row: row["sections"][0].update(action=" "),
                       lambda row: row["design"].update(responsive="")):
            data = creative_fixture()
            mutate(data)
            with self.subTest(data=data):
                self.assert_both("creative", data, False)

    def test_asset_structural_mutations_agree(self):
        for mutate in (lambda row: row.update(width=0), lambda row: row.update(height=16385),
                       lambda row: row.update(width=True), lambda row: row.update(sha256="not-a-hash"),
                       lambda row: row.update(parents=["source", "source"]),
                       lambda row: row["provenance"].update(rights=" "), lambda row: row.update(cost=-1),
                       lambda row: row.update(status="approved")):
            entry = asset("source")
            mutate(entry)
            with self.subTest(entry=entry):
                self.assert_both("assets", {"schema_version": 1, "assets": [entry]}, False)

    def test_snapshot_structural_mutations_agree(self):
        for mutate in (lambda row: row["approval"].pop("source"),
                       lambda row: row["capture"].update(dpr=0),
                       lambda row: row["capture"]["viewport"].update(width=0),
                       lambda row: row["geometry"]["hero"].update(width=-1),
                       lambda row: row["tolerances"].update(geometry=101),
                       lambda row: row["sections"].append("hero")):
            data = snapshot_fixture()
            mutate(data)
            with self.subTest(data=data):
                self.assert_both("snapshot", data, False)

    def test_ancestry_and_unique_ids_require_the_complete_semantic_contract(self):
        data_sets = [{"schema_version": 1, "assets": [asset("a", ["b"]), asset("b", ["a"])]},
                     {"schema_version": 1, "assets": [asset("a", ["b"]), asset("b", ["c"]), asset("c", ["a"])]},
                     {"schema_version": 1, "assets": [asset("a", ["unknown"])]},
                     {"schema_version": 1, "assets": [asset("a"), dict(asset("a"), path="other.png")]},
                     {"schema_version": 1, "assets": [dict(asset("large"), width=16384, height=16384)]}]
        for data in data_sets:
            with self.subTest(data=data):
                # Arbitrary cross-row ancestry is not claimed as JSONSchema proof.
                self.assertTrue(self.validators["assets"].is_valid(data))
                with self.assertRaises(quality.ContractError):
                    quality.assets_contract(data)

    def test_duplicate_section_ids_and_integer_representation_are_explicit_extra_checks(self):
        data = creative_fixture()
        data["sections"].append(copy.deepcopy(data["sections"][0]))
        self.assertTrue(self.validators["creative"].is_valid(data))
        with self.assertRaises(quality.ContractError):
            quality.creative(data)
        data = creative_fixture()
        data["dials"]["motion"] = 2.0
        self.assertTrue(self.validators["creative"].is_valid(data))
        with self.assertRaises(quality.ContractError):
            quality.creative(data)


if __name__ == "__main__":
    unittest.main()
