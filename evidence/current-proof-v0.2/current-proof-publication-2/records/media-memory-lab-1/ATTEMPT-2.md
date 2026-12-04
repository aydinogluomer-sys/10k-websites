# Second actual attempt retained: INCONCLUSIVE

The granted version-2 attempt completed the unchanged workload and all required phase counts, with 38 raw samples. The retained reporter verdict is **INCONCLUSIVE**, because two current CDP process candidates were missing before their .NET StartTime/private-memory read: sample 9 (loaded, PID 28808, chrome.mojom.ProcessorMetrics) and sample 26 (disposed, PID 20932, chrome.mojom.UtilWin). CIM enumeration succeeded and retained each candidate's parent/name/creation time, but its .NET start identity and counters were unavailable. They are not assumed to consume zero memory or silently excluded to obtain PASS. No retry or threshold change occurred.

Observed private-byte arithmetic from raw rows matches report.json: baseline median 82,513,920 bytes (78.69 MiB); sampled live maximum 313,917,440 bytes (299.38 MiB); observed difference 231,403,520 bytes (220.68 MiB); last context-closed retained sum 162,820,096 bytes (155.28 MiB), or 76.59 MiB above baseline. No observed numerical excess appears against the original limits, but incomplete ownership accounting prevents whole-run budget acceptance. These are sequential sampled totals, without continuous peak, per-decoder or GPU VRAM attribution.

Counts: baseline 5; loaded 5; forward 4; reverse/rapid jumps 4; source swap 5; disposed 5; context closed/browser alive 5; browser closed 3; plus one initial identity sample and one loading sample. The film and derivative both produced actual presented-frame callbacks (9 original, 3 derivative); intrinsic dimensions stayed 960×720 and 640×480 respectively. The fallback and controls survived disposal/media removal. These state observations are not latency or semantic visual-quality conclusions.

The first-to-baseline sample gap is 4,976.5 ms, spanning initial bridge/identity capture and optional metadata before a fixture context existed. The raw first collector duration and per-PID timestamps remain retained. Requested cadence was 1,000 ms; observed median gap was 1,010.9 ms, minimum 999.3 ms. No startup continuous peak is claimed. The environment's launchAtUtc field reflects metadata-capture time in this version; the browser-launch-request action is the authoritative actual launch-order timestamp.

Actual action/sample ordering was inspected instead of inferred from phase names. Each of the four forward and four reverse/jump seek-settled actions has one later sample starting after settlement and before the next mutation; the two derivative seek settlements have two and three such samples. The exact request/settle/start timestamps, states and sample indices are in attempt-2-builder-inspection.json. This establishes the observed ordering only; it is not a new latency analysis.

Cleanup is independently distinguishable from memory acceptance. Browser.close returned at 2026-11-12T14:55:37.098Z. Subsequent raw samples 35, 36 and 37 each enumerated successfully and showed all eight actually recorded PID+StartTime identities as missing, with no live owned row and zero summed alive private bytes. This measures absence of the tracked identities at those observations; it does not repair the two earlier missing candidate-counter reads or retrospectively change attempt-1's NOT_MEASURED termination status. The runner awaited bridge quit and server close and exited with code 1 for the retained INCONCLUSIVE verdict. Browser/server/bridge ownership is returned to root; no further execution is authorized or running from this invocation.

Both identity-v2-before-launch.json and identity-v2-after-close.json match all 18 prepared bindings, five version-2 control artifacts and four environment file hashes. An additional current check confirms all original 18 input files remain unchanged. The original failure, original preparation, original input archive and fixed budget remain intact. Optional Browser.getBrowserCommandLine stayed UNAVAILABLE with the original capability error and did not interrupt the run. Actual Browser.getVersion retained Chrome/157.0.8103.50 in Windows headless mode.

Root and a separate independent reviewer must adjudicate the retained actual evidence. This builder does not close original audit 36, device/field performance, accessibility or any release gate.

### Execution Summary

- Policy: engineering-core
- Risk: Moderate
- Status: NOT_VERIFIED
- Changed: Actual attempt-2 evidence, identity sidecars and read-only builder inspection only.
- Verified: All required phase counts; raw arithmetic; action/sample ordering; three observations of eight tracked identities missing after browser close; unchanged 18+5+4 prepared identities and original 18 inputs.
- Limitations: Overall memory verdict remains INCONCLUSIVE because two current CDP candidates lacked .NET start/counter reads; initial 4.98-second cadence gap; independent acceptance pending. No latency/GPU VRAM/device/release claim.
