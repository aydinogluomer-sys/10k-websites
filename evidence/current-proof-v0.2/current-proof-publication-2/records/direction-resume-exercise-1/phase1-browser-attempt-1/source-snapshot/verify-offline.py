"""Offline source/asset integrity only; does not run or render the visitor action."""
from __future__ import annotations

import hashlib
import json
import subprocess
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT.parents[2]
SOURCE_ROOT = WORKSPACE / "work/github-push/10k-websites"
SOURCE_ASSET = SOURCE_ROOT / "examples/showcases/cinematic/rotor.svg"
SOURCE_MEDIA_RECORD = SOURCE_ROOT / "examples/showcases/cinematic/media-build.json"


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class Document(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.nodes: list[tuple[str, dict]] = []

    def handle_starttag(self, tag: str, attrs: list) -> None:
        self.nodes.append((tag, dict(attrs)))


checks: list[dict] = []


def require(condition: bool, name: str, detail: str) -> None:
    checks.append({"check": name, "status": "PASS" if condition else "FAIL", "detail": detail})


record = json.loads(SOURCE_MEDIA_RECORD.read_text(encoding="utf-8"))
source_hash = sha(SOURCE_ASSET)
require(source_hash == record["sourceSha256"], "owned-asset-record", source_hash)
tree = ET.fromstring(SOURCE_ASSET.read_bytes())
circles = tree.findall(".//{http://www.w3.org/2000/svg}circle")
bolt_positions = {(node.get("cx", "0"), node.get("cy", "0")) for node in circles if node.get("r") == "15"}
expected_positions = {("0", "-203"), ("176", "-102"), ("176", "102"), ("0", "203"), ("-176", "102"), ("-176", "-102")}
require(bolt_positions == expected_positions, "original-six-connection-coordinates", "Six source r=15 circles retain original positions.")
require(sum(node.get("r") == "115" and node.get("fill") == "url(#hole)" for node in circles) == 1, "original-central-aperture", "One original r=115 aperture boundary.")

for direction in ("A", "B"):
    folder = ROOT / "proposals" / direction
    document = Document()
    document.feed((folder / "index.html").read_text(encoding="utf-8"))
    ids = [attrs["id"] for _, attrs in document.nodes if "id" in attrs]
    require(all(value == 1 for value in Counter(ids).values()), f"{direction}:unique-html-ids", str(len(ids)))
    missing_refs = []
    external_refs = []
    for tag, attrs in document.nodes:
        for ref_name in ("aria-labelledby", "aria-describedby", "for"):
            for ref in attrs.get(ref_name, "").split():
                if ref not in ids:
                    missing_refs.append(ref)
        for ref_name in ("src", "href"):
            ref = attrs.get(ref_name)
            if not ref:
                continue
            if ref.startswith("#"):
                if ref[1:] not in ids:
                    missing_refs.append(ref)
            elif ":" in ref or ref.startswith("//"):
                external_refs.append(ref)
            elif not (folder / ref).is_file():
                missing_refs.append(ref)
    require(not missing_refs, f"{direction}:local-file-and-label-references", str(missing_refs))
    require(not external_refs, f"{direction}:no-external-html-references", str(external_refs))
    require(sha(folder / "assets/rotor.svg") == source_hash, f"{direction}:exact-owned-asset-copy", source_hash)
    images = [attrs for tag, attrs in document.nodes if tag == "img"]
    require(len(images) == 1 and images[0].get("width") == "960" and images[0].get("height") == "720" and bool(images[0].get("alt")), f"{direction}:source-image-metadata", "960×720, one non-empty alt; actual rendered geometry unobserved.")
    for name in ("appearance", "finish"):
        radios = [attrs for tag, attrs in document.nodes if tag == "input" and attrs.get("name") == name]
        require(len(radios) == 2 and sum("checked" in attrs for attrs in radios) == 1 and all("required" in attrs for attrs in radios), f"{direction}:{name}-radio-contract", "Two required options, one default.")
    syntax = subprocess.run(["node", "--check", str(folder / "app.js")], capture_output=True, text=True, check=False)
    require(syntax.returncode == 0, f"{direction}:javascript-syntax", (syntax.stderr or syntax.stdout).strip() or "node --check exit 0; no DOM execution.")
    for source_file in (folder / "style.css", folder / "app.js"):
        source_text = source_file.read_text(encoding="utf-8")
        require(not any(token in source_text for token in ("https://", "http://", "fetch(", "XMLHttpRequest", "@import", "localStorage", "sessionStorage")), f"{direction}:{source_file.name}-no-external-or-persistence-api", "Static source check only.")

require(sha(ROOT / "proposals/A/app.js") == sha(ROOT / "proposals/B/app.js"), "same-visitor-action-source", "A and B use byte-identical JavaScript.")
manifest = {
    "kind": "controlled-direction-and-resume-demonstration-phase1",
    "createdUtc": datetime.now(timezone.utc).isoformat(),
    "phase": 1,
    "implementationStatus": "IMPLEMENTED",
    "visitorActionStatus": "NOT_RUNTIME_VERIFIED",
    "renderStatus": "NOT_RUN",
    "directionSelection": None,
    "acceptedCheckpoint": None,
    "phase2": "NOT_STARTED",
    "sourceRoot": "work/github-push/10k-websites",
    "sourceAsset": {"path": "examples/showcases/cinematic/rotor.svg", "sha256": source_hash, "bytes": SOURCE_ASSET.stat().st_size},
    "sourceMediaRecord": {"path": "examples/showcases/cinematic/media-build.json", "sha256": sha(SOURCE_MEDIA_RECORD), "filmCopiedOrUsed": False},
    "files": [{"path": str(path.relative_to(ROOT)).replace("\\", "/"), "sha256": sha(path), "bytes": path.stat().st_size} for path in sorted(ROOT.rglob("*")) if path.is_file() and path.name not in {"phase1-source-manifest.json", "offline-checks.json"}],
    "limits": ["No browser, server, rendering, provider, package install or network execution.", "No accepted working slice or full-site completion is claimed.", "Hashes attest current bytes, not visual or runtime quality."]
}
(ROOT / "phase1-source-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
result = {"scope": "offline static/integrity checks only", "visitorActionStatus": "NOT_RUNTIME_VERIFIED", "renderStatus": "NOT_RUN", "allOfflineChecksPass": all(check["status"] == "PASS" for check in checks), "checks": checks}
(ROOT / "offline-checks.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"allOfflineChecksPass": result["allOfflineChecksPass"], "checks": len(checks), "failed": [check for check in checks if check["status"] == "FAIL"], "sourceAssetSha256": source_hash, "visitorActionStatus": "NOT_RUNTIME_VERIFIED"}, ensure_ascii=False, indent=2))
raise SystemExit(0 if result["allOfflineChecksPass"] else 1)
