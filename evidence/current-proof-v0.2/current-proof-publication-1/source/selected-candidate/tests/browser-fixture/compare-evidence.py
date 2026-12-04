"""Approval-aware comparison of real browser fixture captures. No project baseline is approved."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import sys

SKILL_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(SKILL_ROOT / "scripts"))
import quality


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path)
    args = parser.parse_args()
    evidence = args.evidence.resolve()
    checks = []
    for width in (320, 390, 768, 1024, 1440, 1920):
        for motion in ("normal", "reduce"):
            name = f"{width}-{motion}.json"
            paths = {key: evidence / key / name for key in ("industrial", "typography-change", "local-change", "footer-regression")}
            sources = {key: read(path) for key, path in paths.items()}
            assert all(source["approval"] == {"status": "candidate"} for source in sources.values())
            baseline = copy.deepcopy(sources["industrial"])
            # In-memory authority fixture, analogous to a unit test sentinel. Never
            # write this back or represent it as approval of a real site's design.
            baseline["approval"] = {"status": "approved", "by": "synthetic-test-owner", "source": "synthetic browser integration fixture", "version": "1"}
            typography = sources["typography-change"]
            assert baseline["capture"] == typography["capture"]
            rejected = quality.compare(baseline, typography)
            assert rejected["status"] == "FAIL", rejected
            assert any(item["key"] == "tokens.type:headline" for item in rejected["differences"]), rejected
            expected_keys = {"tokens.type:headline", "geometry.hero", "geometry.evidence", "geometry.details", "geometry.footer"}
            assert {item["key"] for item in rejected["differences"]} <= expected_keys, rejected
            authorized = {key: {"by": "synthetic-test-owner", "source": "typography-change fixture request", "reason": "Change headline size and resulting document flow"} for key in expected_keys}
            accepted = quality.compare(baseline, typography, authorized)
            assert accepted["status"] == "PASS", accepted
            local_allowed = {key: {"by": "synthetic-test-owner", "source": "local-change fixture request", "reason": "Change headline text and resulting document flow"} for key in ("text.headline", "geometry.hero", "geometry.evidence", "geometry.details", "geometry.footer")}
            local = quality.compare(baseline, sources["local-change"], local_allowed)
            assert local["status"] == "PASS", local
            footer = quality.compare(baseline, sources["footer-regression"], local_allowed)
            assert footer["status"] == "FAIL", footer
            assert any(item["key"] == "text.footer" and not item["authorized"] for item in footer["differences"]), footer
            checks.append({"capture": name, "unauthorized_typography": rejected["status"], "authorized_typography": accepted["status"], "authorized_local_change": local["status"], "unauthorized_footer": footer["status"], "changed_typography_keys": [item["key"] for item in rejected["differences"]], "input_sha256": {str(path.relative_to(evidence)): hashlib.sha256(path.read_bytes()).hexdigest() for path in paths.values()}})
    report = {"schema_version": 1, "status": "PASS", "comparisons": len(checks) * 4, "capture_pairs": len(checks), "checks": checks, "source_sha256": {"quality.py": hashlib.sha256((SKILL_ROOT / "scripts" / "quality.py").read_bytes()).hexdigest(), "compare-evidence.py": hashlib.sha256(Path(__file__).read_bytes()).hexdigest()}, "limitation": "Synthetic in-memory approval metadata verifies comparator behavior only. All original browser captures remain candidates. No real design is approved by this test."}
    target = evidence / "comparison-report.json"
    target.write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    print(json.dumps({"status": "PASS", "comparisons": len(checks) * 4, "report": str(target)}))


if __name__ == "__main__":
    main()
