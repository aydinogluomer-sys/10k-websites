"""The installable inventory is identical in a Git clone and an export."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from distribution import distribution_files, inventory
from validate_bundle import validate


class BundleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=os.environ.get("CWE_TEST_TMP"), ignore_cleanup_errors=True)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "clone"
        self.root.mkdir()
        self.config = {
            "schema_version": 1, "name": "10k-websites", "max_files": 500,
            "max_file_bytes": 25 * 1024 * 1024,
            "include_files": ["SKILL.md", "distribution.json"],
            "include_directories": ["agents", "scripts", "references"],
            "excluded_directory_names": [".git", "__pycache__", "node_modules", "dist", "build", ".cache"],
            "excluded_suffixes": [".pyc", ".tmp"], "archive_policy": "History is not installed."}
        self.write("distribution.json", json.dumps(self.config))
        self.write("SKILL.md", "# Skill\n\n[Reference](references/guide.md)\n")
        self.write("references/guide.md", "# Guide\n")
        self.write("agents/openai.yaml", "interface:\n  display_name: Example\n")
        self.write("scripts/entry.py", "print('example')\n")

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def test_real_git_metadata_caches_and_outputs_do_not_change_export_inventory(self):
        subprocess.run(["git", "init", "--quiet", str(self.root)], check=True, capture_output=True)
        original = inventory(self.root)
        for index in range(520):
            self.write(".git/objects/metadata-" + str(index), "not a bundle file")
        for directory in ("scripts/__pycache__", "scripts/node_modules", "scripts/dist", "scripts/build", "scripts/.cache"):
            self.write(directory + "/invalid.json", "invalid JSON outside distribution")
        self.write("docs/evidence/history.json", "archived invalid JSON")
        self.write("verification-output/current.json", "generated invalid JSON")
        self.write("scripts/imported.pyc", "cache")
        self.assertEqual(inventory(self.root), original)
        export = Path(self.temp.name) / "export"
        for path in distribution_files(self.root):
            destination = export / path.relative_to(self.root)
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, destination)
        self.assertEqual(inventory(export), original)
        self.assertEqual(validate(self.root), validate(export))
        self.assertEqual(validate(export)["status"], "PASS")
        self.assertEqual(validate(export)["files"], 5)

    def test_missing_selected_file_and_missing_reference_fail(self):
        (self.root / "agents/openai.yaml").unlink()
        self.assertEqual(validate(self.root)["status"], "FAIL")
        self.write("agents/openai.yaml", "interface: {}\n")
        (self.root / "references/guide.md").unlink()
        report = validate(self.root)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(any("guide.md" in error for error in report["errors"]))

    def test_reference_to_excluded_history_is_not_mistaken_for_shipped_file(self):
        self.write("docs/evidence/history.md", "# Historical receipt\n")
        self.write("SKILL.md", "# Skill\n\n[History](docs/evidence/history.md)\n")
        report = validate(self.root)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(any("outside distribution" in error for error in report["errors"]))

    def test_relative_reference_escape_fails_even_when_destination_exists(self):
        (self.root.parent / "outside.md").write_text("outside", encoding="utf-8")
        self.write("SKILL.md", "[Outside](../outside.md)\n")
        self.assertEqual(validate(self.root)["status"], "FAIL")

    def test_nonfinite_json_in_distribution_is_rejected(self):
        self.write("references/bad.json", '{"size": NaN}')
        report = validate(self.root)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(any("Invalid JSON" in error for error in report["errors"]))

    def test_real_distribution_limit_is_not_relaxed_for_a_clone(self):
        for index in range(496):
            self.write("references/doc-" + str(index) + ".md", "# Reference\n")
        report = validate(self.root)
        self.assertEqual(report["status"], "FAIL")
        self.assertTrue(any("500" in error for error in report["errors"]))

    def test_external_archive_link_is_not_a_required_installation_file(self):
        self.write("SKILL.md", "[Archive](https://example.test/archive/1)\n")
        self.assertEqual(validate(self.root)["status"], "PASS")


if __name__ == "__main__":
    unittest.main()
