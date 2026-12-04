"""Media ancestry must be acyclic; component dependency cycles stay separate."""
import copy
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import quality


def asset(name, parents=()):
    return {"id": name, "path": name + ".png", "sha256": "a" * 64,
            "media_type": "image/png", "width": 1, "height": 1,
            "provenance": {"source": "original fixture", "rights": "test fixture"},
            "status": "proposed", "parents": list(parents)}


class AssetLineageTests(unittest.TestCase):
    def test_indirect_two_and_three_node_cycles_rejected_without_mutation(self):
        for entries in ([asset("a", ["b"]), asset("b", ["a"])],
                        [asset("a", ["b"]), asset("b", ["c"]), asset("c", ["a"])],
                        [asset("descendant", ["a"]), asset("a", ["b"]), asset("b", ["a"])]):
            with self.subTest(ids=[entry["id"] for entry in entries]):
                data = {"schema_version": 1, "assets": entries}
                original = copy.deepcopy(data)
                with self.assertRaisesRegex(quality.ContractError, "asset lineage cycle: a -> b -> .*a"):
                    quality.assets_contract(data)
                self.assertEqual(data, original)

    def test_cycle_in_disconnected_component_is_rejected(self):
        data = {"schema_version": 1, "assets": [asset("root"), asset("crop", ["root"]),
                                                  asset("a", ["b"]), asset("b", ["a"])]}
        with self.assertRaisesRegex(quality.ContractError, "lineage cycle"):
            quality.assets_contract(data)

    def test_diamond_and_shared_ancestor_are_valid_regardless_of_array_order(self):
        entries = [asset("master"), asset("crop", ["master"]), asset("grade", ["master"]),
                   asset("poster", ["crop", "grade"]), asset("independent")]
        for ordered in (entries, list(reversed(entries))):
            data = {"schema_version": 1, "assets": ordered}
            self.assertIs(quality.assets_contract(data), data)

    def test_long_derivation_chain_has_no_python_recursion_limit(self):
        entries = [asset("a0")]
        entries.extend(asset("a" + str(i), ["a" + str(i - 1)]) for i in range(1, 2500))
        quality.assets_contract({"schema_version": 1, "assets": list(reversed(entries))})

    def test_long_chain_back_edge_rejected(self):
        entries = [asset("a0", ["a1499"])]
        entries.extend(asset("a" + str(i), ["a" + str(i - 1)]) for i in range(1, 1500))
        with self.assertRaisesRegex(quality.ContractError, "lineage cycle"):
            quality.assets_contract({"schema_version": 1, "assets": entries})

    def test_unknown_and_self_parent_still_rejected(self):
        for parent, message in (("missing", "unknown parent"), ("a", "parent itself")):
            with self.subTest(parent=parent), self.assertRaisesRegex(quality.ContractError, message):
                quality.assets_contract({"schema_version": 1, "assets": [asset("a", [parent])]})

    def test_cli_reports_cycle_as_invalid_contract(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True) as directory:
            path = Path(directory) / "cycle.json"
            path.write_text(json.dumps({"schema_version": 1, "assets": [asset("a", ["b"]), asset("b", ["a"])]}),
                            encoding="utf-8")
            output = io.StringIO()
            with redirect_stdout(output):
                result = quality.main(["validate", "assets", str(path)])
            self.assertEqual(result, 2)
            self.assertIn("lineage cycle", json.loads(output.getvalue())["error"])

    def test_component_graph_cycle_policy_is_unchanged(self):
        graph = {"schema_version": 1, "nodes": {"a": {"depends_on": ["b"]}, "b": {"depends_on": ["a"]}}}
        result = quality.affected(graph, ["a"])
        self.assertEqual(result["cycle_nodes"], ["a", "b"])
        self.assertEqual(result["affected"], ["a", "b"])


if __name__ == "__main__":
    unittest.main()
