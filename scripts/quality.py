#!/usr/bin/env python3
"""Narrow local design contracts and regression comparison; Python standard library only.

Approval fields record claimed authority. The calling agent must verify that claim
against the user's actual instructions. This program cannot authenticate approval.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

DOMAINS = ("text", "tokens", "assets", "geometry", "motion", "interactions")
STATUSES = {"candidate", "proposed", "reviewed", "approved", "deployed"}
MAX_JSON = 8 * 1024 * 1024
MAX_ASSET = 512 * 1024 * 1024
CREATIVE_MODES = ("cinematic", "premium-business", "product", "dashboard", "editorial", "enhancement", "audit")


class ContractError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise ContractError(message)


def obj(value, label):
    require(isinstance(value, dict), f"{label} must be an object")
    return value


def nonempty(value, label):
    require(isinstance(value, str) and bool(value.strip()), f"{label} must be nonempty text")
    return value


def number(value, label, minimum=None, maximum=None):
    require(type(value) in (int, float) and math.isfinite(value), f"{label} must be finite numeric")
    require(minimum is None or value >= minimum, f"{label} below minimum {minimum}")
    require(maximum is None or value <= maximum, f"{label} above maximum {maximum}")
    return value


def integer(value, label, minimum=0, maximum=100000):
    require(type(value) is int and minimum <= value <= maximum,
            f"{label} must be an integer in {minimum}..{maximum}")


def keys(value, required, optional=(), label="document"):
    obj(value, label)
    require(set(required) <= set(value), f"{label} missing fields: {sorted(set(required)-set(value))}")
    require(set(value) <= set(required) | set(optional),
            f"{label} unknown fields: {sorted(set(value)-set(required)-set(optional))}")


def string_list(value, label, unique=False):
    require(isinstance(value, list), f"{label} must be an array")
    for item in value:
        nonempty(item, label)
    require(not unique or len(value) == len(set(value)), f"{label} has duplicates")


def json_tree(value, label="value", depth=0):
    require(depth <= 32, f"{label} nesting exceeds 32")
    if value is None or type(value) in (str, bool):
        return
    if type(value) in (int, float):
        number(value, label)
    elif isinstance(value, list):
        for child in value:
            json_tree(child, label, depth + 1)
    elif isinstance(value, dict):
        for key, child in value.items():
            nonempty(key, label + " key")
            json_tree(child, label + "." + key, depth + 1)
    else:
        raise ContractError(f"{label} is not JSON data")


def approval(value, label="approval"):
    keys(value, ("status",), ("by", "source", "version"), label)
    require(value["status"] in STATUSES, f"{label}.status invalid")
    for key in ("by", "source", "version"):
        if key in value or value["status"] in {"approved", "deployed"}:
            nonempty(value.get(key), label + "." + key)


def snapshot(data):
    keys(data, ("schema_version", "capture", "approval", "sections", *DOMAINS, "tolerances"), ("locks",))
    require(type(data["schema_version"]) is int and data["schema_version"] == 1, "snapshot schema_version must be 1")
    capture = data["capture"]
    keys(capture, ("viewport", "dpr", "browser", "fonts_hash", "state", "reduced_motion"),
         ("network", "data_hash", "animation_time"), "capture")
    keys(capture["viewport"], ("width", "height"), label="capture.viewport")
    for key in ("width", "height"):
        integer(capture["viewport"][key], "viewport." + key, 1, 16384)
    number(capture["dpr"], "capture.dpr", 0.1, 10)
    for key in ("browser", "fonts_hash", "state"):
        nonempty(capture[key], "capture." + key)
    require(type(capture["reduced_motion"]) is bool, "capture.reduced_motion must be boolean")
    approval(data["approval"])
    string_list(data["sections"], "sections", True)
    for domain in DOMAINS:
        obj(data[domain], domain)
        json_tree(data[domain], domain)
    for name, rect in data["geometry"].items():
        keys(rect, ("x", "y", "width", "height"), label="geometry." + name)
        for dimension in ("x", "y", "width", "height"):
            number(rect[dimension], "geometry." + name + "." + dimension,
                   0 if dimension in {"width", "height"} else None)
    keys(data["tolerances"], ("geometry",), label="tolerances")
    number(data["tolerances"]["geometry"], "tolerances.geometry", 0, 100)
    locks = data.get("locks", [])
    require(isinstance(locks, list), "locks must be an array")
    seen = set()
    for lock in locks:
        keys(lock, ("id", "description", "by", "source", "version", "allowed", "forbidden", "dependencies", "verification"), label="lock")
        for key in ("id", "description", "by", "source", "version", "verification"):
            nonempty(lock[key], "lock." + key)
        require(lock["id"] not in seen, "duplicate lock ID")
        seen.add(lock["id"])
        for key in ("allowed", "forbidden", "dependencies"):
            string_list(lock[key], "lock." + key, True)
    json_tree(data)
    return data


def creative(data):
    required = ("schema_version", "brand_premise", "target_visitor", "desired_action", "mode", "dials", "sections", "design", "acceptance")
    keys(data, required, ("product_truth", "differentiator", "signature_interaction", "constraints"))
    require(type(data["schema_version"]) is int and data["schema_version"] == 1, "creative schema_version must be 1")
    for key in ("brand_premise", "target_visitor", "desired_action"):
        nonempty(data[key], key)
    require(data["mode"] in CREATIVE_MODES, "creative mode invalid")
    keys(data["dials"], ("experimentation", "motion", "density", "performance"), label="dials")
    for key, value in data["dials"].items():
        integer(value, "dials." + key, 1, 10)
    require(isinstance(data["sections"], list) and data["sections"], "creative sections must be a nonempty array")
    ids = set()
    for section in data["sections"]:
        keys(section, ("id", "purpose", "visitor_question", "evidence", "hierarchy", "asset", "action"), label="creative section")
        for key, value in section.items():
            nonempty(value, "section." + key)
        require(section["id"] not in ids, "creative section IDs duplicate")
        ids.add(section["id"])
    keys(data["design"], ("typography", "palette", "grid_spacing", "responsive", "motion", "accessibility", "assets"), label="design")
    for key, value in data["design"].items():
        nonempty(value, "design." + key)
    string_list(data["acceptance"], "acceptance", True)
    require(data["acceptance"], "creative acceptance cannot be empty")
    json_tree(data)
    return data


def valid_hash(value, label):
    require(isinstance(value, str) and len(value) == 64 and all(c in "0123456789abcdef" for c in value), f"{label} must be lowercase SHA256")


def assets_contract(data):
    keys(data, ("schema_version", "assets"))
    require(type(data["schema_version"]) is int and data["schema_version"] == 1, "assets schema_version must be 1")
    require(isinstance(data["assets"], list), "assets must be an array")
    seen = set()
    paths = set()
    for asset in data["assets"]:
        keys(asset, ("id", "path", "sha256", "media_type", "width", "height", "provenance", "status", "parents"),
             ("model", "settings", "prompt_hash", "created", "cost", "continuity"), "asset")
        for key in ("id", "path", "media_type"):
            nonempty(asset[key], "asset." + key)
        require(asset["id"] not in seen, "duplicate asset ID")
        seen.add(asset["id"])
        require(asset["path"] not in paths, "duplicate asset path")
        paths.add(asset["path"])
        valid_hash(asset["sha256"], "asset.sha256")
        integer(asset["width"], "asset.width", 1, 16384)
        integer(asset["height"], "asset.height", 1, 16384)
        require(asset["width"] * asset["height"] <= 80000000, "asset dimensions exceed 80M pixels")
        keys(asset["provenance"], ("source", "rights"), ("provider", "reference_hash"), "provenance")
        for key, value in asset["provenance"].items():
            nonempty(value, "provenance." + key)
        require(asset["status"] in {"proposed", "accepted", "rejected", "superseded"}, "asset status invalid")
        string_list(asset["parents"], "asset.parents", True)
        if "prompt_hash" in asset:
            valid_hash(asset["prompt_hash"], "asset.prompt_hash")
        if "cost" in asset:
            number(asset["cost"], "asset.cost", 0)
    for asset in data["assets"]:
        require(set(asset["parents"]) <= seen, "unknown parent asset")
        require(asset["id"] not in asset["parents"], "asset cannot parent itself")
    # Media derivation is a directed acyclic lineage, unlike the separately
    # reported component dependency graph. Use an explicit DFS stack so a valid
    # long derivation chain does not depend on Python's recursion limit.
    parents = {asset["id"]: asset["parents"] for asset in data["assets"]}
    states = {}
    for start in parents:
        if states.get(start) == "done":
            continue
        trail = [start]
        positions = {start: 0}
        states[start] = "visiting"
        pending = [(start, iter(parents[start]))]
        while pending:
            current, ancestors = pending[-1]
            try:
                parent = next(ancestors)
            except StopIteration:
                pending.pop()
                states[current] = "done"
                positions.pop(current)
                trail.pop()
                continue
            if states.get(parent) == "visiting":
                cycle = trail[positions[parent]:] + [parent]
                raise ContractError("asset lineage cycle: " + " -> ".join(cycle))
            if states.get(parent) != "done":
                states[parent] = "visiting"
                positions[parent] = len(trail)
                trail.append(parent)
                pending.append((parent, iter(parents[parent])))
    json_tree(data)
    return data


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def load_json(path):
    path = Path(path)
    require(path.is_file(), f"not a regular file: {path}")
    require(path.stat().st_size <= MAX_JSON, "JSON input exceeds 8 MiB")
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, f"duplicate JSON key: {key}")
            result[key] = value
        return result
    def bad_constant(value):
        raise ContractError(f"nonfinite JSON number: {value}")
    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=pairs, parse_constant=bad_constant)


def changes_contract(data):
    obj(data, "changes")
    for key, permission in data.items():
        nonempty(key, "change key")
        domain, separator, item = key.partition(".")
        require(separator and domain in {*DOMAINS, "sections", "locks"} and item and not any(c in key for c in "*?[]"), "change must name one exact domain.key")
        keys(permission, ("by", "source", "reason"), label="change authority")
        for field, value in permission.items():
            nonempty(value, "change authority." + field)
    return data


def same_json(left, right):
    """Object order is immaterial; boolean/number and absent/null stay distinct."""
    return json.dumps(left, sort_keys=True, separators=(",", ":"), allow_nan=False) == json.dumps(right, sort_keys=True, separators=(",", ":"), allow_nan=False)


def compare(base, candidate, changes=None):
    snapshot(base)
    snapshot(candidate)
    changes = changes_contract({} if changes is None else changes)
    if base["approval"]["status"] not in {"approved", "deployed"}:
        return {"status": "FAIL", "reason": "baseline is not accepted (approved or deployed)", "differences": []}
    if not same_json(base["capture"], candidate["capture"]):
        return {"status": "INCONCLUSIVE", "reason": "capture environment differs", "differences": []}
    if not same_json(base["tolerances"], candidate["tolerances"]):
        return {"status": "FAIL", "reason": "candidate changed baseline comparison tolerances", "differences": []}
    differences = []
    def record(domain, key, before, after):
        name = domain + "." + key
        differences.append({"key": name, "authorized": name in changes,
                            "before": before, "after": after,
                            **({"authority": changes[name]} if name in changes else {})})
    for domain in DOMAINS:
        for key in sorted(set(base[domain]) | set(candidate[domain])):
            before = base[domain].get(key)
            after = candidate[domain].get(key)
            exists = key in base[domain] and key in candidate[domain]
            equal = exists and same_json(before, after)
            if exists and domain == "geometry":
                equal = all(abs(before[k] - after[k]) <= base["tolerances"]["geometry"] for k in before)
            if not equal:
                record(domain, key, {"present": key in base[domain], "value": before},
                       {"present": key in candidate[domain], "value": after})
    for domain in ("sections", "locks"):
        if domain == "sections":
            before_map = {name: index for index, name in enumerate(base[domain])}
            after_map = {name: index for index, name in enumerate(candidate[domain])}
        else:
            before_map = {lock["id"]: lock for lock in base.get(domain, [])}
            after_map = {lock["id"]: lock for lock in candidate.get(domain, [])}
        for key in sorted(set(before_map) | set(after_map)):
            if key not in before_map or key not in after_map or not same_json(before_map[key], after_map[key]):
                record(domain, key, {"present": key in before_map, "value": before_map.get(key)},
                       {"present": key in after_map, "value": after_map.get(key)})
    used = {item["key"] for item in differences if item["authorized"]}
    return {"status": "FAIL" if any(not item["authorized"] for item in differences) else "PASS",
            "differences": differences, "unused_authorizations": sorted(set(changes) - used),
            "authority_note": "Approval and authorization strings are claimed authority; verify against user instructions."}


def affected(data, changed):
    keys(data, ("schema_version", "nodes"))
    require(type(data["schema_version"]) is int and data["schema_version"] == 1, "dependency schema_version must be 1")
    nodes = obj(data["nodes"], "nodes")
    require(len(nodes) <= 4096, "dependency manifest exceeds 4096 nodes")
    require(sum(len(node.get("depends_on", [])) for node in nodes.values() if isinstance(node, dict) and isinstance(node.get("depends_on", []), list)) <= 32768,
            "dependency manifest exceeds 32768 edges")
    for name, node in nodes.items():
        nonempty(name, "node ID")
        keys(node, ("depends_on",), label="node " + name)
        string_list(node["depends_on"], "depends_on", True)
        require(set(node["depends_on"]) <= set(nodes), "unknown dependency node")
    require(changed and set(changed) <= set(nodes), "changed node is unknown or empty")
    reverse = {name: set() for name in nodes}
    for name, node in nodes.items():
        for dependency in node["depends_on"]:
            reverse[dependency].add(name)
    result = set(changed)
    todo = list(changed)
    while todo:
        for name in reverse[todo.pop()]:
            if name not in result:
                result.add(name)
                todo.append(name)
    # Iterative reachability handles cycles without recursion or infinite loops.
    cycles = []
    for start in sorted(nodes):
        stack = [start]
        visited = {start}
        while stack:
            name = stack.pop()
            for dep in nodes[name]["depends_on"]:
                if dep == start:
                    cycles.append(start)
                    stack = []
                    break
                if dep not in visited:
                    visited.add(dep)
                    stack.append(dep)
            if cycles and cycles[-1] == start:
                break
    return {"status": "PASS", "affected": sorted(result), "cycle_nodes": cycles,
            "limitation": "Only declared dependencies are traversed; missing dependencies are unknown."}


def image_dimensions(path):
    """Read dimension headers only. Return (media type, width, height) or None."""
    with Path(path).open("rb") as stream:
        head = stream.read(32)
        if head[:8] == b"\x89PNG\r\n\x1a\n" and head[12:16] == b"IHDR" and len(head) >= 24:
            return "image/png", *struct.unpack(">II", head[16:24])
        if head[:6] in (b"GIF87a", b"GIF89a") and len(head) >= 10:
            return "image/gif", *struct.unpack("<HH", head[6:10])
        if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
            if head[12:16] == b"VP8X" and len(head) >= 30:
                return "image/webp", int.from_bytes(head[24:27], "little") + 1, int.from_bytes(head[27:30], "little") + 1
            if head[12:16] == b"VP8L" and len(head) >= 25 and head[20] == 0x2f:
                bits = int.from_bytes(head[21:25], "little")
                return "image/webp", (bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1
            if head[12:16] == b"VP8 " and head[23:26] == b"\x9d\x01\x2a" and len(head) >= 30:
                w, h = struct.unpack("<HH", head[26:30])
                return "image/webp", w & 0x3fff, h & 0x3fff
        if head[:2] == b"\xff\xd8":
            stream.seek(2)
            scanned = 2
            while scanned < min(MAX_ASSET, Path(path).stat().st_size):
                prefix = stream.read(1)
                scanned += 1
                if not prefix:
                    break
                if prefix != b"\xff":
                    continue
                marker = stream.read(1)
                scanned += 1
                while marker == b"\xff":
                    marker = stream.read(1)
                    scanned += 1
                if not marker or marker in (b"\xd9", b"\xda"):
                    break
                if marker[0] in {0x00, 0x01, *range(0xd0, 0xd9)}:
                    continue
                length_bytes = stream.read(2)
                require(len(length_bytes) == 2, "truncated JPEG length")
                length = int.from_bytes(length_bytes, "big")
                require(length >= 2, "invalid JPEG segment length")
                if marker[0] in {0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf}:
                    frame = stream.read(5)
                    require(len(frame) == 5, "truncated JPEG frame")
                    h, w = struct.unpack(">HH", frame[1:5])
                    return "image/jpeg", w, h
                stream.seek(length - 2, 1)
                scanned += length
    return None


def inspect_assets(data, root):
    assets_contract(data)
    root = Path(root).resolve(strict=True)
    require(root.is_dir(), "asset root must be a directory")
    findings = []
    unknown = []
    checked = []
    for asset in data["assets"]:
        relative = Path(asset["path"])
        require(not relative.is_absolute() and not relative.drive and ".." not in relative.parts and ":" not in asset["path"],
                "asset path must stay relative to root")
        path = (root / relative).resolve(strict=True)
        require(path.is_relative_to(root) and path.is_file(), "asset resolves outside root or is not a file")
        require(path.stat().st_size <= MAX_ASSET, "asset exceeds 512 MiB")
        actual = sha256_file(path)
        if actual != asset["sha256"]:
            findings.append({"asset": asset["id"], "issue": "hash mismatch", "actual_sha256": actual})
        dimensions = image_dimensions(path)
        if dimensions:
            if dimensions != (asset["media_type"], asset["width"], asset["height"]):
                findings.append({"asset": asset["id"], "issue": "media type/dimensions mismatch", "actual": dimensions})
        elif asset["media_type"].startswith("image/"):
            findings.append({"asset": asset["id"], "issue": "unsupported or invalid image header"})
        else:
            unknown.append({"asset": asset["id"], "issue": "dimensions require a media decoder; only hash verified"})
        checked.append({"id": asset["id"], "sha256": actual, "dimensions_header": dimensions})
    return {"status": "FAIL" if findings else "INCONCLUSIVE" if unknown else "PASS", "findings": findings,
            "unverified": unknown, "checked": checked,
            "limitation": "Header dimensions and byte identity do not validate decoding, semantic identity, rights, or temporal continuity."}


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise ContractError(message)


def main(argv=None):
    inputs = {}
    try:
        parser = Parser(description=__doc__)
        sub = parser.add_subparsers(dest="command", required=True, parser_class=Parser)
        validate = sub.add_parser("validate")
        validate.add_argument("kind", choices=("snapshot", "creative", "assets"))
        validate.add_argument("file")
        validate.add_argument("--root")
        comparison = sub.add_parser("compare")
        comparison.add_argument("baseline")
        comparison.add_argument("candidate")
        comparison.add_argument("--changes")
        assets = sub.add_parser("assets")
        assets.add_argument("manifest")
        assets.add_argument("--root", required=True)
        dependencies = sub.add_parser("affected")
        dependencies.add_argument("manifest")
        dependencies.add_argument("--changed", action="append", required=True)
        args = parser.parse_args(argv)
        def read(path):
            inputs[str(Path(path).resolve())] = sha256_file(path)
            return load_json(path)
        if args.command == "validate":
            data = read(args.file)
            {"snapshot": snapshot, "creative": creative, "assets": assets_contract}[args.kind](data)
            result = inspect_assets(data, args.root) if args.kind == "assets" and args.root else {"status": "PASS", "contract": args.kind, "validation": "structure-only"}
        elif args.command == "compare":
            base, candidate = read(args.baseline), read(args.candidate)
            changes = read(args.changes) if args.changes else {}
            result = compare(base, candidate, changes)
        elif args.command == "assets":
            result = inspect_assets(read(args.manifest), args.root)
        else:
            result = affected(read(args.manifest), args.changed)
        result["input_sha256"] = inputs
        print(json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2))
        return {"PASS": 0, "FAIL": 1, "INCONCLUSIVE": 2}[result["status"]]
    except (ContractError, ValueError, TypeError, KeyError, OSError, RecursionError, OverflowError) as error:
        print(json.dumps({"status": "INCONCLUSIVE", "error": str(error), "input_sha256": inputs}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())
