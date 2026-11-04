#!/usr/bin/env python3
"""Controlled PNG RGBA comparison. Needs Pillow; no installs or network actions.

Thresholds and masks must be declared before candidate inspection. Their claimed
approval is checked structurally, not authenticated. Pixel equality is not an
accessibility, temporal, semantic or aesthetic certification.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import warnings

from quality import (ContractError, Parser, approval, integer, keys, load_json,
                     number, require, sha256_file, valid_hash)

MAX_PIXELS = 20000000


def validate_policy(policy, width, height, baseline_hash):
    keys(policy, ("schema_version", "baseline_sha256", "pixel_threshold", "max_changed_ratio"), ("masks",), "image policy")
    require(type(policy["schema_version"]) is int and policy["schema_version"] == 1, "image policy schema_version must be 1")
    valid_hash(policy["baseline_sha256"], "policy.baseline_sha256")
    require(policy["baseline_sha256"] == baseline_hash, "policy baseline SHA256 does not match image")
    integer(policy["pixel_threshold"], "pixel_threshold", 0, 255)
    number(policy["max_changed_ratio"], "max_changed_ratio", 0, 1)
    masks = policy.get("masks")
    rects = []
    if masks is not None:
        keys(masks, ("baseline_sha256", "approval", "rects"), label="masks")
        valid_hash(masks["baseline_sha256"], "masks.baseline_sha256")
        require(masks["baseline_sha256"] == baseline_hash, "mask belongs to another baseline")
        approval(masks["approval"], "masks.approval")
        require(masks["approval"]["status"] == "approved", "mask is not approved")
        require(isinstance(masks["rects"], list), "masks.rects must be an array")
        require(len(masks["rects"]) <= 1000, "too many mask rectangles")
        for rect in masks["rects"]:
            keys(rect, ("x", "y", "width", "height"), label="mask rect")
            for key in ("x", "y"):
                integer(rect[key], "mask." + key, 0, max(width, height))
            for key in ("width", "height"):
                integer(rect[key], "mask." + key, 1, max(width, height))
            require(rect["x"] + rect["width"] <= width and rect["y"] + rect["height"] <= height,
                    "mask rectangle outside image")
            rects.append(rect)
    # Merge row spans so overlapping masks cannot double-count or hide full coverage.
    spans = {}
    for rect in rects:
        for y in range(rect["y"], rect["y"] + rect["height"]):
            spans.setdefault(y, []).append((rect["x"], rect["x"] + rect["width"]))
    masked = 0
    for y, intervals in spans.items():
        merged = []
        for start, end in sorted(intervals):
            if merged and start <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(end, merged[-1][1]))
            else:
                merged.append((start, end))
        spans[y] = merged
        masked += sum(end - start for start, end in merged)
    require(masked < width * height, "masks cover the full image")
    return spans, masked


def compare_images(baseline, candidate, policy):
    try:
        from PIL import Image
    except ImportError as error:
        raise ContractError("Pillow unavailable; install only if authorized or use another controlled image comparator") from error
    baseline = Path(baseline)
    candidate = Path(candidate)
    hashes = {"baseline": sha256_file(baseline), "candidate": sha256_file(candidate)}
    def read(path):
        require(path.stat().st_size <= 256 * 1024 * 1024, "PNG exceeds 256 MiB")
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            try:
                with Image.open(path) as image:
                    require(image.format == "PNG", "only PNG captures are accepted")
                    require(getattr(image, "n_frames", 1) == 1, "animated PNG is not a controlled still capture")
                    require(image.width <= 16384 and image.height <= 16384 and image.width * image.height <= MAX_PIXELS,
                            "PNG dimensions exceed comparison bounds")
                    image.verify()
                with Image.open(path) as image:
                    return image.convert("RGBA")
            except (Image.DecompressionBombError, Image.DecompressionBombWarning) as error:
                raise ContractError("PNG decompression bound exceeded") from error
    before = read(baseline)
    after = None
    try:
        after = read(candidate)
        spans, masked = validate_policy(policy, *before.size, hashes["baseline"])
        if before.size != after.size:
            return {"status": "FAIL", "reason": "image dimensions differ", "baseline_size": before.size,
                    "candidate_size": after.size, "image_sha256": hashes}
        bp, ap = before.load(), after.load()
        changed = 0
        maximum_delta = 0
        width, height = before.size
        for y in range(height):
            intervals = spans.get(y, [])
            interval_index = 0
            for x in range(width):
                while interval_index < len(intervals) and x >= intervals[interval_index][1]:
                    interval_index += 1
                if interval_index < len(intervals) and intervals[interval_index][0] <= x < intervals[interval_index][1]:
                    continue
                delta = max(abs(left - right) for left, right in zip(bp[x, y], ap[x, y]))
                maximum_delta = max(maximum_delta, delta)
                changed += delta > policy["pixel_threshold"]
        compared = width * height - masked
        ratio = changed / compared
        return {"status": "PASS" if ratio <= policy["max_changed_ratio"] else "FAIL",
                "size": before.size, "compared_pixels": compared, "masked_pixels": masked,
                "changed_pixels": changed, "changed_ratio": ratio, "maximum_channel_delta": maximum_delta,
                "pixel_threshold": policy["pixel_threshold"], "max_changed_ratio": policy["max_changed_ratio"],
                "image_sha256": hashes,
                "authority_note": "Policy chronology and claimed mask approval must be verified by the calling agent."}
    finally:
        before.close()
        if after is not None:
            after.close()


def main(argv=None):
    inputs = {}
    try:
        parser = Parser(description=__doc__)
        parser.add_argument("baseline")
        parser.add_argument("candidate")
        parser.add_argument("--policy", required=True)
        args = parser.parse_args(argv)
        for path in (args.baseline, args.candidate, args.policy):
            inputs[str(Path(path).resolve())] = sha256_file(path)
        result = compare_images(args.baseline, args.candidate, load_json(args.policy))
        result["input_sha256"] = inputs
        print(json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2))
        return {"PASS": 0, "FAIL": 1, "INCONCLUSIVE": 2}[result["status"]]
    except (ContractError, ValueError, TypeError, KeyError, OSError, OverflowError, SyntaxError, EOFError) as error:
        print(json.dumps({"status": "INCONCLUSIVE", "error": str(error), "input_sha256": inputs}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())
