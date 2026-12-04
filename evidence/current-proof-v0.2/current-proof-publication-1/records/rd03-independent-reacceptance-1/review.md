# RD03 independent scoped reacceptance

**Verdict: VERIFIED_FIXED for the current source bound to showcases-9.** The long Turkish FIELD queue title now has a broad reading row at 320/390 CSS px, with owner directly below and priority/date/completion grouped on the following row. This closes RD03 only. UQA-1's separate closure remains unchanged; no whole-design or release verdict is given.

I reviewed existing artifacts without launching a browser/server or changing candidate code/tests. Eight actual PNGs were inspected: the before/after queue captures at both phone widths, current9 created states at both phone widths, and current9 default 1440/1920 desktop states. `receipt.json` records every inspected image's SHA256 and dimensions, source bindings, and raw measurement excerpts.

## Finding and oracle

The defect was the narrow queue reading measure, despite the earlier increase to 14px titles and 12px essential metadata. Acceptance therefore requires a materially wider, legible title in the queue, readable ordering of its associated data, unchanged complete title, retained type, and the existing default desktop layout. A page merely avoiding horizontal overflow is insufficient. The targeted runner's ≥90%-of-table-width assertion is a useful project-specific test, not a universal readability threshold or the sole visual judgment.

| CSS viewport | Before title width / table width | After title width / table width | Result |
|---|---|---|---|
| 320px | 68.08 / 251.63px (27.1%) | 241.61 / 251.63px (96.0%) | The title changes from a tall narrow strip to three clear title lines above owner/metadata |
| 390px | 117.41 / 313.22px (37.5%) | 303.22 / 313.22px (96.8%) | The title changes to two broad title lines above owner/metadata |

The before320 PNG visibly splits “değerlendirme” across lines; its measured word range has two line positions. After320 keeps that word on one line. At390 the word was already on one line before, so that aspect is not claimed as a new improvement there; the reading measure and overall wrapping are the improvement. Both targeted after observations retain the full title, 14px task text, 12px owner/date/priority/headers, focus on the created row, and no horizontal overflow. Priority/date/action begin below the title/owner cell. The before/after recorder is byte-identical and reports 0/2 then 2/2, with the relevant width assertion failing before.

The actual current9 created PNGs retain the wider phone composition. They do not squeeze the title beside priority/date again. Current9's source-bound measurements report 14/12px critical type at both phone and desktop widths. Its default 1440/1920 document height is 900px; the two actual 900px-high initial PNGs show the complete overview, queue/detail, activity and footer. These support the retained desktop lock within the tested initial state.

## Source and evidence identity

All 24 current9 manifest entries match both the archived frozen file and current candidate bytes. In particular:

| Current candidate input | SHA256 |
|---|---|
| `examples/showcases/dashboard/style.css` | `68dbc59a8038492027843b5c2480f083ff5354655814d15f464ff72eba4612aa` |
| `examples/showcases/dashboard/app.mjs` | `30068243788ebf2e2b7f1eb6af307b7914bc1efb1f69c1c04b2e34ad3a01b64a` |
| `examples/showcases/dashboard/index.html` | `2f54c82c1ddf9ee55dfa2789acf3cd3f3fde0ef9d8fb2b4a843fe99de9cf4193` |

The targeted before and after snapshots each contain four dashboard inputs. All actual files match their manifests and the corresponding original full6/full7 source snapshot files and manifests. No unavailable historical input was reconstructed. The common recorder SHA256 is `2b185857baa5db0d8a76d17f9b019f35033665d24030276388705e8cbf109b6d`.

Current CSS is not incorrectly labeled identical to the older RD03-after CSS (`324bcbd7…`). The entire older CSS is an exact prefix of current CSS; the later appended rules concern selected-detail/new-action/storage-note presentation. The phone grid/title rules are unchanged. The row construction fragment from clearing `#tasks` through creating its task rows is also byte-identical between targeted-after and current app (fragment SHA256 `9e6a40bd1983643e3fcbd55d84669668f6ad5320930022d1c4e71ce38723fe30`). Current9 actual renders provide the additional bridge after subsequent F5/storage lifecycle changes.

## Disagreements and limits

No disagreement with scoped RD03 closure was found. Readability improvement is a model review of actual authored renders, supported by source-bound measurements. There was no fresh browser execution by this reviewer. The existing reports identify Chrome 156.0.8078.80; current9 records CSS viewports, DPR1 and 900px height. Physical-device/touch behavior, actual screen-reader listening, browser zoom and accessibility conformance remain unverified. Reported Chrome table/header/cell roles are not assistive-technology certification. These results do not generalize to every title, browser or design quality dimension.

### Execution Summary

- Policy: engineering-core
- Risk: Moderate
- Status: VERIFIED
- Changed: Independent review and receipt only; candidate/tests unchanged.
- Verified: Eight actual renders, original before/after input identity, all 24 current9/current file matches, recorded title-width/type/desktop measurements and unchanged phone rules.
- Limitations: RD03 only; existing Chrome/CSS-viewport evidence, no fresh browser, physical-device or screen-reader execution. No whole-design/release approval.
