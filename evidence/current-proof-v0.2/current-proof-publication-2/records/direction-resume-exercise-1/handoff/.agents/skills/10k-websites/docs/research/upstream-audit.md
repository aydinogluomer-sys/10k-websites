# Upstream source audit

Observed 2026-10-25. This is source inspection, not execution of upstream tests. No upstream implementation is copied into the new skill. Each checkout is a shallow snapshot; commit identities are in `source-manifest.json`.

## 10k-websites

Snapshot: `b01a74dcd7bf1cfdc8448ed077f6d333fc329e40`.

The repository contains substantive code: static scroll/depth and tracked-film typography engines; FFmpeg encoding/tracking/review tools; browser checks; PHP form backend; six Node test files. The new work should retain its strongest concepts—whole-page narrative, preview before expensive video, semantic static fallback, displayed-frame typography, provenance and full film review—through original implementations and contracts. It should not claim upstream is merely a prompt collection.

No LICENSE/COPYING file or explicit repository redistribution grant was found in the tracked tree or searched text. Public access and a README invitation to install do not establish permission to redistribute the engines. Decision: ADAPT general concepts in original code; DEFER bundled reuse unless rights are clarified. This finding is a packaging boundary, not a claim about ownership disputes.

### Prioritized gaps and observable acceptance

| ID | Finding and source | Priority | Remediation | Verification |
|---|---|---|---|---|
| UP-01 | `SKILL.md` Pipeline hard-locks OpenArt, Hostinger and plain HTML; unchanged engine copying is required. | P1 | Provider and hosting capability contracts; existing-stack profile; no paid integration assumption. | Standalone static and React scenarios work without either provider; unsupported capability returns explicit unavailable. |
| UP-02 | Cinema/type choreography is mandatory for every build, including noncinematic business needs. | P1 | Independent modes and intensity dials; restrained editorial/dashboard modes. | Dashboard fixture has clear data interactions without forced video, parallax or pinning. |
| UP-03 | `engine/scene.js:95` creates a Blob URL. No revoke/abort/dispose lifecycle API was found; `:252–259` register observers/global listeners without teardown. | P1 | Original per-instance lifecycle; abort pending work, revoke URLs, remove listeners, disconnect observers. | Mount/unmount/remount and route churn leave no active callbacks, observers or URLs; stale async completions cannot change detached elements. |
| UP-04 | `scene.js:141–158` allocates WebGL program/buffer/textures; this DepthImage has no context-loss/disposal handler. `fx.js` aurora does have a separate dispose handler, so the gap is not universal. | P1 | Per-scene ownership and explicit context-loss fallback/disposal. | Context-loss injection preserves readable content and CTA; allocated resources are disposed once. |
| UP-05 | `scene.js:75–76` arms loading once, while phone-gate changes at `:259` rerun mode selection. The selected media/poster is not reloaded after responsive transitions. | P1 | Asset variant selection tied to actual chosen source; cancellation/replacement policy. | Desktop→portrait→desktop test observes intended source, poster, geometry and cue map with no duplicate downloads beyond policy. |
| UP-06 | `filmtype.js:231–233` re-registers requestVideoFrameCallback without retaining/cancelling its handle. | P1 | Frame callbacks follow component lifecycle and visibility; fallback is explicitly labelled approximate where exact presentation data is absent. | Callback cancellation on disposal; no text mutations after teardown; frame-repeat/reverse/jump outcomes deterministic. |
| UP-07 | `tools/typesync.mjs:63` always derives fps from FILMTRACK.wide, although `filmtype.js:228` selects phone fps. | P1 | Variant-specific frame/time mapping and source hash. | A 24fps wide / 30fps phone fixture validates each against its own map; stale source hash invalidates evidence. |
| UP-08 | `tools/check.mjs:164` uses one 3.5:1 caption contrast cutoff. This is a custom readability heuristic, not WCAG AA conformance. | P1 | Distinguish heuristic from WCAG text-size/weight-aware ratios and manual temporal contrast checks. | 4.2:1 normal text is flagged; qualifying large text at 3:1 is treated correctly; backgrounds sampled at actual states. |
| UP-09 | Current automated viewport checks cover 1440px and 375/390px; no controlled versioned screenshot baseline comparator was found. | P1 | Scenario-based viewport/state matrix; environment fingerprint; approved/candidate baseline separation. | 320, 390, 768, 1024, 1440, 1920 and an unrelated-footer mutation detect overflow or unauthorized drift, with intentional differences reviewable. |
| UP-10 | Valuable plan/provenance prose exists, but no machine-enforced design-lock dependency graph or accepted-baseline mutation gate was found. | P1 | Explicit manifests for design, copy, section order, assets, motion and evidence dependencies. | Replacing one keyframe invalidates affected descendants; unrelated evidence stays current; accepted baseline cannot be overwritten by a candidate run. |
| UP-11 | `tools/package.json` uses semver ranges and no lockfile is tracked in the tools tree. `report.mjs:172` can install Lighthouse at runtime. | P2 | Explicit optional dependency discovery and reproducible version reporting; core tests offline. | No implicit install/network in core validation; tested dependency versions in report. |
| UP-12 | Tools emit useful console output/contact sheets; a general evidence schema and native skill activation benchmark are not present. | P2 | Machine-readable reports with source revisions, status distinctions and realistic activation datasets. | Unavailable/not-run/failed remain distinct; independent model tests are reported separately from deterministic router tests. |

All runtime defects above are source-inferred and should be reproduced before claiming they were fixed in upstream. The new skill can close the corresponding requirements with original local fixtures without modifying upstream.

## Other source decisions

- Anthropic Frontend Design (ADAPT): subject-specific direction, disciplined typography, content-led originality and restraint. Its current examples/default heuristics are not universal bans; no executables or runtime QA in this skill directory.
- Anthropic Skill Creator (ADAPT): realistic positive/negative evals, blind comparisons and separate qualitative review. Its `run_eval.py` invokes Claude CLI and writes `.claude/commands`; it is not a verified Codex activation harness. The new system must not label a keyword classifier as native activation proof.
- Anthropic Webapp Testing (ADAPT): inspect rendered state before action and manage local-server cleanup. Do not copy universal networkidle/fixed-timeout rules: explicit app-ready and locator assertions are more reliable for polling/streaming apps. `with_server.py` shell process cleanup does not prove all descendant processes stop on Windows.
- Microsoft Playwright CLI (INTEGRATE optionally): real snapshot/action/trace/video functionality and integration tests. Current inspected package depends on a prerelease Playwright build; use actual installed capabilities and report versions, avoid silently installing latest. Prefer a task's available browser tooling and its constraints.
- Addy Osmani Web Quality Skills (ADAPT): clear field/lab separation and p75 Core Web Vitals; task-focused references. The HTML analyzer is a Bash/jq/grep heuristic, not browser QA, WCAG certification or React source analysis. Use cross-platform original checks where needed.
- Kensaurus Audit Accessibility (ADAPT): per-route keyboard probes and explicit WCAG 2.2 additions complement axe. Do not inherit all-Level-A=P0 severity, fixed automation coverage percentages, mandatory external services, or CDN injection without environment permission. Heuristic heading/target/focus tests require contextual manual adjudication.

## Independence boundary

The new web skill must load and run with engineering-core absent. No import, mandatory read, schema ownership, resolver, package dependency or callback into engineering-core is needed. Co-use is additive: web artifacts expose design decisions and evidence; whichever repository workflow is already active consumes them. Do not modify engineering-core or reimplement its orchestration, authority or release status machinery.
