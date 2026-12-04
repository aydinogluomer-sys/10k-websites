# Design regression protection

Use for any change to accepted design. A local request must not silently redesign surrounding surfaces.

## Baseline and capture

Keep separate versioned design-system, section, text, asset, geometry, screenshot, motion, interaction-state and mobile baselines. Record baseline authority/version and capture environment: viewport/DPR, browser version, font hash/readiness, state/animation time, reduced-motion mode, network and relevant dynamic data. A newly generated capture is a proposal until approved.

`scripts/quality.py compare` compares domain snapshots and exact authorized change entries; `scripts/image_diff.py` performs controlled PNG pixel differences. Neither decides artistic superiority. Environment mismatch is `INCONCLUSIVE`; changed approved domains fail unless a narrowly scoped current authorization records source/authority/reason. Do not regenerate a baseline to hide failure.

For machine-readable snapshots and change permissions, use the exact [tool contracts](tooling.md), not a newly invented JSON shape. Validate each produced snapshot with `quality.py validate snapshot`, then run the intended comparison on the actual candidate and authorization files. Keep extra provenance or review notes in a separate record when the schema has no corresponding field. An invalid or unexecuted record is not a verified handoff; preserve its error and correct the record before claiming tool compatibility. Candidate status does not confer approval.

Classify a difference as authorized intentional, visually equivalent, potentially beneficial but unauthorized, unintended regression or inconclusive. Visual equivalence and beneficial changes need review; pixel equality alone does not establish semantic correctness. Masks belong to the approved baseline and cover only truly nondeterministic regions. Do not expand a mask after seeing a defect.

## Selective invalidation

`quality.py affected` follows explicit asset/component dependencies. If the hero master changes, invalidate dependent crops, footage, anchors and scene checks; rerun navigation/footer checks only when their dependencies change or a shared surface is affected. Never preserve a “pass” for a changed dependency. Unlisted dependencies are a manifest gap, not proof that a surface is unaffected.

Examples of regressions that should block the affected delivery: removed/reordered locked sections, product identity drift, changed approved copy, a new footer, unreadable phone layout, broken CTA, missing static fallback, leaked listeners after navigation or stale typography on reverse scroll. Preserve the previous verified reference while correcting them.

## Evidence freshness

Attach implementation/assets/capture hashes to reports. After final relevant edits rerun affected checks. A test report from earlier bytes is historical. The helper computes direct input hashes; it cannot attest reviewer independence or enforce user authority. Keep one project evidence record if another selected engineering workflow already owns it.
