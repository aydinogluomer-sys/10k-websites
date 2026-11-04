# Independent runtime review

Review date: 2026-10-26. Scope: `assets/runtime/media-provider.mjs`, `assets/runtime/scroll-video.mjs`, their runtime tests and API documentation. No production implementation was edited by this reviewer. The root agent applied fixes; the reviewer reran independently written probes against the resulting bytes.

## Findings and disposition

1. **Finite dimensions / validation — resolved.** Original media module SHA256 `46bbc617cc5fafbda4792ffd345ab11ff8132bac986b48a2d9b2ca9090934f1c` accepted an aspect ratio of 400 nines followed by `:1`; retrieval produced `width=Infinity`, and `validateAsset` returned valid. `1:1000000` produced width zero. A supplied infinite width/string height was also considered valid. Current source rejects ratios that cannot produce finite positive bounded integer dimensions before job acceptance and requires actual numeric dimensions.
2. **Timeline arithmetic — resolved.** Original scroll module SHA256 `2e3a661c413493c0eb023e6f36964114314c9204cbd11fdb21cfc70e6715420a` returned Infinity for the midpoint between finite channel values -1e308 and 1e308. A midpoint between times -1e308 and 1e308 incorrectly sampled zero instead of 50. Current convex-combination/half-scaled arithmetic returns the expected finite values.
3. **Nonfinite metadata idempotency — resolved.** Original media source accepted `cameraControl:{x:Infinity}` and treated it as equivalent to `{x:null}` under the same key because JSON stringification collapsed the numeric value. Current source rejects nonfinite/non-JSON/cyclic metadata before mutation.
4. **Failed construction cleanup — resolved.** Original scroll source installed seven video listeners and mutated original video/fallback visibility when `onState:null` or a throwing callback caused construction to fail. No controller handle was returned for cleanup. Current source validates callbacks before mutation and rolls back owned listeners, frame callbacks and visibility after setup failure. Independent checks covered invalid callback, throwing callback and throwing scheduler.
5. **Array-shaped idempotency — resolved.** Interim media SHA256 `b1cf071061ae95387b38a56276b666c1031a1158f4a8536f469d01400b28a356` accepted a decorated array with `kind`/`prompt` properties; canonicalization ignored those properties and reused the old job for a changed prompt. Current source rejects array-shaped root requests and custom named properties on nested arrays.

Original reproductions are retained in `repro.mjs` and `lifecycle-repro.mjs`; their original failure inputs are now expected to be rejected. `independent.test.mjs` contains eight current acceptance/negative-path checks rather than merely checking source phrases.

## Current verification

- Runtime suite: 25 passed, zero failed.
- Independent boundary suite: eight passed, zero failed.
- Actual localhost-only Edge/Chromium probe: passed keyboard end/home seek, rapid/reverse targets, presented-frame telemetry, six responsive widths, reduced-motion static alternative, missing-media failure, restoration and disposal. The injected missing-video 404 was expected.
- Fresh 320/1440 PNG captures were visually inspected: text, motion heading, slider, status and controls remain readable and visible. This is a technical synthetic fixture observation, not an aesthetic approval.
- Billing accounting negative paths preserve state after rejected operations and retain actual gross charge/refund/overrun evidence. Runtime documentation describes mock metadata and accounting limitations honestly; no live-provider claim was found in the reviewed surface.

Current exact hashes, environment and browser timestamp are in `review-results.json` and the delivered `docs/evidence/runtime/source-hashes.json`. Updated unit log, six screenshots, browser JSON and WebM session identify the final run. No further actionable defect was found within this bounded review. Other skill modules, physical mobile/Safari behavior, live billing/provider integration, artistic quality and complete accessibility/performance remain outside its coverage.
