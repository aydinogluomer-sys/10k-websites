# Optional local tooling

Run from the skill directory or use absolute script paths. Tools never install packages, approve a design, invoke a paid provider or publish a site. Use the target project's existing equivalent when available. Runtime primitives are optional and independent of these authoring tools.

| Tool | Requirement | What it actually proves |
|---|---|---|
| `quality.py` | Python 3.12+ standard library | Narrow creative/snapshot/asset contracts, controlled domain differences, local hash/header checks and declared dependency closure |
| `image_diff.py` | Python + existing Pillow | Controlled PNG RGBA pixel comparison with a baseline-bound policy |
| `frame_review.py` | Python + existing FFmpeg/ffprobe | Frame/contact-sheet/half-speed evidence extraction; semantic continuity remains review work |
| `browser_check.mjs` | Node + existing Playwright and Chromium | Configured loopback browser interactions, health/overflow, six widths, reduced-motion captures and candidate snapshots |
| `score_activation.py` | Python standard library | Metrics for externally recorded activation decisions; it does not run Codex |
| `validate_bundle.py` | Python standard library | UTF-8/JSON/local-link and package integrity; it does not prove creative quality |
| `check_evidence.py` | Python standard library | Declared evidence inputs still match their recorded bytes; not proof that tests ran |
| `contrast.py` | Python standard library | Opaque sRGB color-pair ratio for a declared normal/large/non-text use; not a page audit |
| `journey_check.mjs` | Node 22 + existing Playwright/browser | Explicit required route/state/lock/asset coverage, task assertions, focus and supported DOM text-paint contrast; unresolved paint remains INCONCLUSIVE |
| `media_existing.py` | Python + existing FFmpeg/ffprobe | Exact owned-source copy, decoded delivery derivative/contact sheet and lineage registry proposal; rights and visual continuity remain review obligations |
| `environment.py`, `verify.py` | Python; Node for runtime checks | Tool discovery without installation and one scope-aware acceptance command; skipped/unavailable scopes remain visible |
| `build_bundle.py`, `install_bundle.py` | Python standard library | Exact lean export, explicit-target preview/conflict binding, external backups and identity-checked rollback; no global path selection |

## Contract and regression commands

```sh
python scripts/quality.py validate creative work/creative.json
python scripts/quality.py validate snapshot work/candidate.json
python scripts/quality.py assets work/assets.json --root /absolute/project
python scripts/quality.py compare work/approved.json work/candidate.json --changes work/authorized-changes.json
python scripts/quality.py affected work/dependencies.json --changed hero-master
python scripts/image_diff.py work/approved.png work/candidate.png --policy work/image-policy.json
python scripts/check_evidence.py work/evidence-inputs.json --root /absolute/project
python scripts/contrast.py '#7b7b7b' '#ffffff' --kind normal
```

Contracts live in `contracts/`. Validators implement the project's narrow rules; they are not generic JSON Schema interpreters. `validate` without `assets --root` checks structure, not local asset bytes. Status/exit codes are `PASS`/0, `FAIL`/1 and `INCONCLUSIVE` or invalid invocation/2. Always inspect the machine-readable report, not just the exit code.

Snapshots require controlled `capture`, claimed `approval`, unique ordered `sections`, domain maps (`text`, `tokens`, `assets`, `geometry`, `motion`, `interactions`), and baseline geometry tolerance. Candidate capture metadata must match; environmental drift is inconclusive. Browser snapshots are candidates and collect only annotated/selected surfaces. They are not complete inventories of arbitrary websites.

Authorize only the exact changed domain key, for example:

```json
{"text.headline":{"by":"current user","source":"current request","reason":"approved headline correction"}}
```

These strings do not authenticate approval: the calling agent must reconcile them with the actual user instruction. Wildcards are rejected. An authorization for the headline cannot cover footer drift. Section insertions/reorders are checked per section ID/index; authorize affected positions only when the actual requested scope allows them. Accepted lock metadata is compared separately.

Dependency format:

```json
{"schema_version":1,"nodes":{"hero-master":{"depends_on":[]},"hero-phone":{"depends_on":["hero-master"]},"hero-check":{"depends_on":["hero-phone"]},"footer-check":{"depends_on":[]}}}
```

Cycles are reported and traversal terminates; undeclared/unknown nodes are errors. A missing relationship cannot be inferred as independent. See the asset schema for hash, dimensions, rights/provenance and parent fields. Header checks do not decode or certify image/video identity.

Evidence-input format is `{"schema_version":1,"inputs":{"src/hero.js":"actual lowercase SHA256"}}`. `check_evidence.py` fails with `freshness: STALE` if any declared input changes or disappears, while unrelated files do not invalidate that record. Build this input list from the actual source/assets/configuration used by a check; an incomplete manifest cannot prove whole-project freshness. Store it alongside the existing project evidence, not in a competing ledger.

PNG policy:

```json
{"schema_version":1,"baseline_sha256":"64 lowercase hexadecimal characters from the baseline","pixel_threshold":8,"max_changed_ratio":0.001}
```

Set tolerances before inspecting the candidate and bind the policy to the actual baseline hash. Optional masks require their own baseline hash, approved authority record and in-bounds rectangles; full-image or collectively full coverage is rejected. Pixel deltas are not perceptual or artistic judgments. A changed screenshot size fails; for an intentionally different capture environment first establish a separately reviewed comparable baseline.

## Browser and temporal evidence

Use [the browser fixture protocol](../tests/browser-fixture/PROTOCOL.md) for supported recipe actions and local capture setup. Annotate stable section/copy/geometry/asset IDs and specify semantic CSS tokens; inspect the actual browser and adapt selectors to the target application. Configured actions can change application state, so use a local authorized fixture, not production forms.

```sh
node scripts/browser_check.mjs --url http://127.0.0.1:5173 --out work/browser-candidate --recipe tests/browser-fixture/recipe.json --playwright /installed/playwright --executable /installed/chromium
python scripts/frame_review.py /local/approved-video.mp4 --out work/frame-review --frames 12 --width 640 --half-speed
```

Use a new output directory for frame extraction; it never overwrites masters/evidence. A failed extraction writes an incomplete manifest. The silent half-speed file omits audio intentionally. Requested frame timestamps are not verified presentation timestamps. Full playback, frame stepping, joining-point inspection and semantic continuity still require review.

Run the motion demo's separate real-browser smoke with the environment variables documented in [runtime-api.md](runtime-api.md). Unit mocks, actual browser decode, physical-device behavior and live-provider checks are separate evidence scopes.

## Maintainer verification

```sh
python -m unittest discover -s tests -p "test_*.py" -v
node --test tests/runtime/*.test.mjs
python scripts/validate_bundle.py
```

Use `python scripts/verify.py --out /absolute/new-report` for the complete requested core scope; add `--media` or configured browser/journey scopes only when relevant. See [verification scopes](../docs/verification.md) and [installation preview/rollback](../docs/quickstart.md). Full-checkout showcase and framework tests are separate from the lean installation.

On restricted Windows environments, set the optional task-specific `CWE_TEST_TMP` to an existing writable scratch directory for tests; tests otherwise use the OS temporary directory. Pillow-dependent tests explicitly skip if the package is unavailable; report skips and do not call screenshot verification passed. Browser/media requirements likewise remain explicit. No test needs paid generation.
