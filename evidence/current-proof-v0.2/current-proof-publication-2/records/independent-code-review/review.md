# Independent current-code review — 2026-11-05

Read-only review of audit-remediation-2026-11-04 in work/github-push/10k-websites against df9d31e9de72d42efa146c1e39cb5a1532696d25. This is a bounded implementation/gate review, not a whole-release acceptance verdict. Candidate sources were not edited. All review artifacts are outside the repository.

## Actionable findings

1. **P2 — Node skipped required tests become full PASS.** `scripts/verify.py:89` counts only Python's `skipped=(N)` form. An actual Node 26 test containing only `test.skip('required behavior',()=>{})` exits 0 and prints `tests 1`, `pass 0`, `skipped 1`; current `run_command` records `status: PASS`, `skipped: 0`. This contradicts the documented skipped-required-test boundary and audit item 4. See `probe-results.json`, `required-but-skipped.test.mjs`, and exact `node-skip.log`. The run_command receipt binds the log SHA256. Remedy: recognize the actual Node test reporter's skipped/todo/cancelled/zero-executed outcomes and keep incomplete required execution partial or failing. A negative gate test must invoke Node and observe its real output rather than only print a Python-like summary.

2. **P2 — DOM contrast omits a supported text paint override and can certify invisible text.** `scripts/journey_check.mjs:113` extracts `style.color` without `style.webkitTextFillColor`; the renderer at lines 89–97 uses only that extracted foreground. For `<p style="color:black;-webkit-text-fill-color:white;background:white;font:16px sans-serif">…</p>`, the current paint model returns PASS with ratio 21 although the foreground paint override is white. `contrast-probe.mjs/json` records the bounded pure input-boundary probe; no browser run is claimed. This is an explicit missing computed property, not a request for universal CSS paint reconstruction. Include the actual computed text fill in measurement, or conservatively return INCONCLUSIVE when it differs from the supported foreground model. Browser corroboration and a negative control are required before closing this finding. Pseudo-element paints and overlapping sibling media are also absent from extraction, so current documentation's general “video backgrounds produce INCONCLUSIVE” statement is broader than the implemented model; this report does not claim to have browser-proved those additional cases.

## Independently executed checks

- `test_contract_consistency.py`: 7/7 PASS on Python 3.14 with the explicitly supplied jsonschema dependency. Valid old modes remain accepted; documented cross-row/int-representation semantic differences are distinguished from structural parity.
- `test_asset_lineage.py`: 8/8 PASS, including long chains and two/three-node, disconnected and long-back-edge cycle negatives.
- `test_install_bundle.py`: 4/4 PASS, covering conflict/backup/restore, stale inventory, injected swap failure, unsafe archive path and identity mismatch.
- Node 26 focused portable/journey/initial-media-error tests: 14/14 PASS with no skips. This checks the actual new initial-error branch and retained independent assertions; no browser involved.
- Built the actual selected lightweight payload (79 files) outside the repository. Clone/export inventories were identical, and actual clone/export validation both returned PASS. See `probe-results.json`; archive/export remain in this review directory.
- `git diff --name-only BASE -- docs/evidence evals` returned no tracked historical changes. This is scoped to historical tracked paths; new current eval files remain separate.
- Read actual React app, SSR server, hydration client, build and browser test. Inspected the separately supplied react-browser-3/results.json (15 recorded PASS groups) and node-current-2.txt (35 PASS). These are existing receipts inspected, not tests independently rerun by this reviewer. No additional actionable runtime/React implementation finding was established in the reviewed delta.

## Frozen source identity

SHA256 at review freeze (uppercase display is equivalent to lowercase):

| Path | SHA256 |
|---|---|
| scripts/verify.py | 47DB3F8EB2919807091A302014D5E3F811579481E897B1D752EB7AA31EACDB67 |
| scripts/journey_check.mjs | 8CF184D4F1BA453D6617B8D18FB86B62E23A3FDE89FAC7709897FCB19516BCAD |
| scripts/quality.py | 3544BA15291370CB598FA25E37BBA7697131491A7E28B7D3050AAFA97BFCE820 |
| assets/runtime/scroll-video.mjs | EAF407BC8EB6ED0639AC23D6ACF1A72926FC8B5E94B19160432017D12DA7AE7D |
| examples/framework-react/app.mjs | EAA3327CC3316DAA7EC504AF49B7225FFA0AFABFAB0A4E019B064D1E8831D863 |

Later fixes require new evidence; this report and probes preserve the pre-fix observation.

### Execution Summary

- Policy: engineering-core
- Risk: Moderate
- Status: NOT_VERIFIED
- Changed: Review artifacts only; no candidate edits.
- Verified: Focused current checks above, actual package/export parity, and two negative probes.
- Limitations: Two actionable gate/paint findings remain. Browser/physical-device/manual AT, broad creative acceptance and whole-release gates were not performed by this reviewer.
