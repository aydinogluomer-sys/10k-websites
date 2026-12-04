# Verification and evidence scopes

The full checkout and lightweight bundle share the explicit `distribution.json` inventory. `.git`, caches, dependencies and generated output do not count as skill files. The established 500-file and 25 MiB individual-file bounds remain. `scripts/distribution.py` is the common selector for bundle validation, packaging and source identity.

## One entry command

```sh
python scripts/verify.py --out /absolute/new-report-directory
python scripts/verify.py --out /absolute/another-new-directory --media --browser --playwright /installed/playwright --executable /installed/browser
```

Reports must be outside the source tree in a directory that does not yet exist. Existing results are never replaced. The CLI records command/log hashes and the current selected source identity. Exit 0 means all requested local scopes passed, 1 means a failure, and 2 means partial/unavailable coverage. Read `verification.json`; an unrequested browser, physical device or live provider is never silently certified.

| Scope | Execution and actual meaning |
|---|---|
| Core | Bundle integrity, dependency-free Python contracts, current Node runtime/journey unit tests, portable independent tests. The schema parity maintainer tests use the explicitly declared `jsonschema` development dependency. |
| Media | Only with `--media`: actual local FFmpeg/ffprobe frame extraction plus Pillow image comparisons. Missing tools produce UNAVAILABLE, not PASS. |
| Browser | Only with `--browser`: original 108-context technical browser fixture using an explicitly installed browser. This does not certify a real phone or creative quality. |
| Journey | `--journey-url http://127.0.0.1:PORT --journey-contract /path/task.json` calls `scripts/journey_check.mjs`; missing required route/state/lock/asset coverage cannot become verified delivery. |
| Archive | Full checkout: byte verification of versioned `evidence/*/final-manifest.json`. The old v0.1.1 input manifest is resolved at pinned commit `df9d31e9de72d42efa146c1e39cb5a1532696d25`; it is not tested against changed v0.2 code. Lightweight exports state NOT_INCLUDED. |

The Python core runner separates optional image/media integrations; all original tests remain available through `python -m unittest discover -s tests -p 'test_*.py' -v`. Missing or skipped required tests remain partial. Logs can contain machine-specific paths; the summary's normalized command view is a derived view, not the original historical execution record.

## Reproduce independent tests in a fresh clone

```sh
node --test tests/portable/independent.test.mjs
node --test tests/runtime/*.test.mjs tests/journey/*.test.mjs
```

The full checkout also keeps the seven portable runtime probes (not included in the lightweight bundle):

```sh
node docs/evidence/independent-review/runtime-probes.mjs /absolute/checkout /absolute/new-probe-result.json
```

The portable test preserves all original independent assertions and changes only two import prefixes. [Provenance](../tests/portable/provenance.json) binds the original and derived bytes. The unchanged originals remain in the [historical archive](https://github.com/aydinogluomer-sys/10k-websites/tree/df9d31e9de72d42efa146c1e39cb5a1532696d25/docs/evidence/runtime-review). Old pre-fix reproducers and the mutating historical finalizer are not current acceptance commands.

Stored snapshot comparison can be replayed on a COPY of historical captures, because `tests/browser-fixture/compare-evidence.py` writes a report into its supplied folder. Never point it at the canonical accepted history to make a new current receipt. Source freshness and historical byte integrity are different questions.

## CI and compatibility

The workflow tests Python 3.12/3.14 crossed with Node 22/24/26. Its actions are pinned to official commit IDs. A separate explicitly provisioned CI job installs optional browser/media dependencies and runs actual desktop Chromium checks. Runtime scripts do not perform those installations. [Playwright's official CI documentation](https://playwright.dev/docs/ci) describes the required installed browser/system dependencies.

A committed workflow is configuration, not evidence that hosted CI ran. The accepted release receipt must identify the tested commit and actual local/hosted results. No automatic deployment is configured. Manual screen-reader, zoom/reflow, physical iOS/Android and real field performance remain separate, recorded tasks.

Full-checkout optional tasks have their own input-bound reports:

```sh
node tests/showcases/run.mjs --playwright /installed/playwright --chrome /installed/chrome --output /absolute/new-showcase-report
node examples/framework-react/browser-test.mjs /absolute/new-react-report /installed/playwright /installed/chrome
node scripts/media_budget.mjs --out /absolute/new-media-lab --budget tests/media-budget/axis-budget.example.json --playwright /installed/playwright --browser /installed/chrome
```

Build the React example first as its README describes. The media lab's budget must be declared before measurement and match the AXIS reference; sampled request-to-presented time includes scheduling/seek/decode/compositor callback, not isolated decoder or physical display latency. Its RGBA frame-size proxy is not GPU memory. The tested `performance=high` static route is available when rich video does not meet a chosen budget. These reference/framework/media-lab commands need the full checkout and are not standalone lean-install acceptance. Use one browser job at a time on constrained hosts. Real-device and AT work follows the [manual task plan](https://github.com/aydinogluomer-sys/10k-websites/blob/main/docs/manual-acceptance.md).

## Historical state and authority

The v0.1.1 experiment and account records are immutable historical observations. Their dates, snapshots, pending fields, unknown provider results and superseding current records must be read together. A past user approval/request ID is evidence about that old session, not authority for a new task. A local UUID alone does not prove provider-side idempotency or a successful charge.

For external review, use project-relative manifests and exact output artifacts in the repository's [benchmark archive](https://github.com/aydinogluomer-sys/10k-websites/tree/main/evidence/benchmark-v0.1.1). Its source index links the separate public view to the original export without rewriting raw history. External Python/Node/browser executables remain environment dependencies, not missing project files.
