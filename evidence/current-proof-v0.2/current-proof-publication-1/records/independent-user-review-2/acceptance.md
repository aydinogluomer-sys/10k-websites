# UQA-1 independent affected-flow reacceptance

Disposition: **UQA-1 VERIFIED_FIXED for the exact source below.** No candidate edits by this reviewer. The original `independent-user-review-1/attempt2/` source snapshot, failing report and PNG remain intact; that failure is historical evidence, not erased by this closure. The earlier unaffected YER/normal-F5/type/no-JavaScript evidence remains separately identified. This is an affected-flow acceptance, not whole-release approval.

## Current source identity

`source-identity.json` records frozen copies served before browser launch, the independent test script hash, and every exercised source hash. The report verifies `sourceDrift: []` and `priorEvidenceChanges: []` after the run.

| Changed candidate input from independent review 1 | Current SHA256 |
|---|---|
| `examples/showcases/dashboard/app.mjs` | `30068243788ebf2e2b7f1eb6af307b7914bc1efb1f69c1c04b2e34ad3a01b64a` |
| `examples/showcases/dashboard/index.html` | `2f54c82c1ddf9ee55dfa2789acf3cd3f3fde0ef9d8fb2b4a843fe99de9cf4193` |
| `examples/showcases/BRIEF.md` | `e63652f5c23cd5194696ef6a2b7c1c0808ea2525de9610ec30d982b3589e6d5e` |
| Added `tests/showcases/offline-session.mjs` | `b53476b9a63833d2610145dcc15b5a6decd50d1b796e28001467aee7196542ff` |

The exact comparison is in `changed-inputs.json`. Other previously frozen sources are unchanged. The dashboard diff introduces explicit catalog availability, renders restored state before the first request, uses available local-only totals before catalog success, labels the empty-detail region correctly, and preserves the known in-page dataset on refresh failure. No new catalog cache/backend persistence is introduced. Its stricter four-base-ID response check is consistent with the authored four-record fixture.

## Independent oracle and observed results

The oracle came from UQA-1: persisted local records must be present as real selectable rows and matching detail/counts when the first F5 request fails; failure feedback must accurately identify what is available; a successful retry must merge catalog records and pending completions without duplication or ID reuse. A no-cache initial failure must not present static fixture counts or claim the whole queue is complete. Existing successful in-page data must remain intact after a later failed refresh.

`reaccept.mjs` is a new independent recorder, not a copy of the builder's six-case runner. It freezes and serves exact inputs, holds an actual reload request before returning 503, and uses normal user creation/completion/filter/retry controls. Chrome 156.0.8078.80, Node v26.3.0, Windows host, headless, reduced motion, CSS height 900px. All contexts/browser/server were serial and closed before handing the slot back.

| Independent group | Result |
|---|---|
| Restored local open+completed work, pending request → 503 → retry, 390px | PASS |
| Same integration at 1440px | PASS |
| Initial 503 without storage → create local task → retry, 390px | PASS |
| Mutated known dataset → in-page refresh 503 → retry, 1440px | PASS |

For each restored-state group, one open and one completed local record survive F5. The open row is already present while the catalog request is held pending; its detail and pressed selection agree. The partial overview is labeled local and reads one open, one completed, 50%; the 503 notice explicitly says other catalog work/totals are unknown. The completed filter exposes the completed local record and disables completion. Retry loads six records total, preserves both local completion and the pending base completion, returns to the enabled refresh control, and shows four open/ten completed with full-catalog labels. A subsequent created record receives a different ID.

The no-cache failure shows zero available local records, a correctly named empty-detail region with an unknown ID, accurate local zero totals and an explanation of unknown catalog work. Creating a local task works in this state; retry produces five distinct records and preserves its selected detail. The in-page failure preserves the exact previously known tasks, rows, detail and overview; retry preserves them again.

Raw observations and page-error arrays are in `report.json`: **4 PASS, 0 FAIL; no page errors; no source drift; no change to prior evidence.** Viewed actual `restored-1440-503.png` and `no-cache-390-503.png`; their file hashes are in `render-inspection.json`. The displayed row/detail/metrics and error/empty compositions match the observed DOM state without horizontal overflow.

## Scope and limits

The builder's retained 14 manual groups and 12 focus/layout groups are separate builder evidence. This reviewer did not repeat those unaffected groups or the full fifty-group suite. The orchestrator owns the final current full9 run and any release decision. Existing identity, assets and styles are unchanged by this bounded correction; broader current rendering remains subject to that final run.

The original actual user report still has no supplied desktop OS/browser version. Its actual zoom results remain user-reported; these are CSS viewport checks, not actual browser zoom. Physical iOS/Android and assistive-technology listening remain UNAVAILABLE/NOT_RUN. Same-tab bounded session storage is the accepted lifetime; no account, cross-device or backend guarantee is inferred.

### Execution Summary

- Policy: engineering-core
- Risk: Moderate
- Status: VERIFIED
- Changed: Independent reacceptance evidence only; UQA-1 closed on the exact current source.
- Verified: Four affected integration groups passed; two actual PNGs inspected; current and preserved-evidence hashes bound with no drift.
- Limitations: Scoped to UQA-1; final full9/release decision belongs to the orchestrator. Actual zoom, physical devices and screen-reader listening remain unverified.
