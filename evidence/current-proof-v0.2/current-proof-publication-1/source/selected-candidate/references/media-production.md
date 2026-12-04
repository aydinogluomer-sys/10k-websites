# Media production and continuity

Use only when assets need production or replacement. Existing authorized media and static alternatives are first-class paths.

## Provider capability discovery

Discover available tools and official current interfaces. The bundled provider module is a contract and deterministic offline mock; it is not an OpenArt or Higgsfield integration. Do not invent endpoint names, credentials, camera controls, seeds, cancellation or prices. Record each live adapter's provider/model version, authentication location, supported input/reference/start/end frames, ratios, durations/resolutions, asynchronous jobs, rate limits, error classes, retrieval/expiry and cancellation behavior. Unsupported capabilities fail explicitly.

Choose by suitability, identity preservation, temporal consistency, control, quality, cost and latency. “Maximum quality” changes investigation and comparison effort, not a claim that the most expensive model wins. Do not silently replace a failed model with a cheaper or lower-quality one.

Use the authorization model the user actually selected. For metered API billing, obtain a spending allowance and scope before submission. For an existing subscription, the user may authorize task-scoped use of included generations or credits without supplying a numeric monetary budget. Verify the account/plan entitlement and whether the selected operation is included; keep generation and revision bounded to the current brief and compare an initial pilot before dependent work. Do not add API billing, buy credits, upgrade a plan or enable overage without separate authorization. If the user explicitly chooses subscription-only maximum visual quality, preserve that choice rather than repeatedly demanding an API budget.

When numeric cost or credit accounting applies, separate approved limit, committed reservations, actual charges and remaining allowance in one unit. A failed or cancelled job may still consume credits or money. Do not free a reservation until the provider confirms its outcome; unknown or unexpectedly high cost requires reconciliation. A retry must remain inside the authorized entitlement/scope. The mock ledger is process-local accounting, not user authorization, a subscription-entitlement system, a distributed billing control or a provider price guarantee.

## Asset registry

For a live operation reconcile separate facts: current user scope, client request identity, provider-returned job ID, accepted/pending/failed status, retrieved output identity and actual credit/charge receipt. A reused client UUID alone does not prove provider idempotency. If supported receipt/status lookup is absent or fails, keep the outcome UNKNOWN and do not silently resubmit. Historical authorization never grants a new generation. The existing-authorized-media route needs source/rights, integrity, decode and derivative identities, not a fictional live charge.

For each asset record ID, source/provider, model/version if available, creation date, prompt/reference hash, parent IDs, hash/path, rights status, aspect ratio, dimensions, settings, estimate/actual cost, quality and continuity states, approval state and downstream dependencies. Keep accepted masters; derive delivery variants. `quality.py assets` verifies local file hashes and metadata; it cannot verify copyright ownership, subject identity or hidden provider charges.

Storyboard complex media before generation: initial/middle/final composition, actual event, camera trajectory, subject movement, depth/occlusion, typography anchors, readable holds, scroll duration, phone adaptation, reduced-motion and missing-media state. Produce a short pilot for uncertain camera/identity continuity before dependent expensive shots.

## Continuity review

Track subject identity, product geometry/component count, material/color, logo/lettering, lighting, scale, viewpoint, topology and relative positions. Classify each as matched, intentionally changed, occluded, uncertain or failed. Occlusion is not verification.

Inspect full playback, half-speed, joins and intermediate frames; endpoints alone miss morphing/flicker. Use `scripts/frame_review.py` for local FFmpeg contact sheets and frames. It extracts review evidence; it does not automatically detect semantic defects. Check anatomy, unstable boundaries, texture smearing, impossible reflections/camera paths and geometry drift. Compare variants side by side and record the reviewer, timestamp/frame and finding.

Replace an asset only within the approved identity/rights constraints. Changes to a master invalidate dependent crops, footage, typography anchors, mobile variants and relevant evidence, not unrelated site work. The dependency tool reports that affected closure.
