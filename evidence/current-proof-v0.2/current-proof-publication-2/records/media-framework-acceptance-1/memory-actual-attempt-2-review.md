# Independent actual memory attempt-2 review

**Actual desktop process-memory testing occurred; the budget result remains INCONCLUSIVE.** The original report/oracle/raw files are unchanged. This review supplies qualified lifecycle interpretation, not a replacement PASS or retrospective threshold change. Original AUD-36 gains actual memory observations, but its full independent acceptance remains NOT_VERIFIED. AUD-20/AUD-27 and the original seven-criterion review are unchanged.

No browser/server/collector, new controlled probe or measurement was executed by this reviewer. Only offline raw-data/source/hash recomputation and these two new review artifacts were produced. Builder inspection reports were not used as acceptance authority.

## Recomputed observations

All38sample indices are contiguous and all per-sample private/working-set sums match the sums of actual alive rows. The required phase counts are baseline5, loaded5, forward4, reverse-jumps4, source-swap5, disposed5, context-closed5 and browser-closed3, plus2separate initialization samples. No initialization sample is credited to baseline.

| Observed metric | Independently recomputed | Fixed prospective limit |
|---|---:|---:|
| Baseline private median |82,513,920B /78.69140625MiB | Baseline reference |
| Known-process observed private peak |313,917,440B /299.375MiB, sample11 |768MiB |
| Observed peak minus baseline median |231,403,520B /220.68359375MiB |256MiB |
| Last context-closed private sum |162,820,096B /155.27734375MiB | Baseline+128MiB |
| Last context-closed excess above baseline |80,306,176B /76.5859375MiB |128MiB |

No numerical excess appears in the observed values. These are observations of known accounted rows, not certification of unobserved transient-process allocations or continuous peaks. The two incomplete samples retain null counters for the missing utility PID; no memory value was invented for either.

The primary report's metrics match independent recomputation. Its two incomplete samples and INCONCLUSIVE status are preserved. There were zero raw CDP errors, zero enumeration failures and no denied/unreadable/unaccounted-alive row statuses. The raw row-status totals are244alive and41missing; the latter include expected previously owned identities after renderer/context/browser teardown.

Requested cadence was1000ms. The recomputed median is1010.9355ms; maximum4976.5256ms occurs after initialization sample0, whose collector duration was4952.9571ms. This startup gap remains visible and predates fixture loading. Maximum interval after excluding initialization transitions is1448.9523ms, including browser close. This does not recover allocations missed between observations.

## Actual workload and source/environment binding

Each of the four forward and four reverse/jump seek-settled actions has a later same-phase memory sample before the next seek request: forward samples12–15 and reverse/jump samples16–19. The delivery0.5settle precedes samples20–21; delivery reverse/jump settle precedes samples22–24. Thus the actual chronology resolves the prospective caution about phase labels for this run; this finding does not rely on labels alone.

Recorded original and derivative presented-frame counts are9and3, all tagged `presented-frame`. Intrinsic geometry changes from960×720to640×480 after the owned source replacement. Required active phases retain ready media/nonfailed controller states. Disposal records a disposed controller with no pending frame/seek, media disconnected and reset, and visible complete fallback plus connected controls. This is workload/lifecycle evidence, not a new latency comparison.

The prospective copy hash matches preparation-v2.json. The canonical source-before/source-after objects equal the prepared source map. All18prepared+5control files match current hashes, and both actual before/after sidecars independently match all27expected/recorded/current identities:18prepared+5control+4environment. The latter include the dedicated localNode22, Chrome157.0.8103.50 executable, Playwright package metadata and protocol definition bytes. The mandatory CDP environment records actual Chrome157.0.8103.50; the optional command-line diagnostic remains UNAVAILABLE, nonfatal. No altered managed default Node/pwsh identity is substituted for these checked files. The budget bytes/object remain identical to the prospective preparation.

One metadata field is misleading: `environment.launchAtUtc` is14:55:02.323, set when metadata capture begins after the slow early sample. Actual launch-request is14:54:56.633 and the owned root's recorded process start is14:54:56.6727647. Use those raw action/root observations for chronology. The field mismatch does not affect the independently recomputed counters or workload order; a future version should preserve/reuse the actual launch observation or name the later timestamp metadataCapturedAtUtc.

## The two transient PID rows

| Sample | CDP type/PID | Same-sample CIM evidence | Later .NET row |
|---|---|---|---|
|9, loaded | chrome.mojom.ProcessorMetrics /28808 | Parent9944, chrome.exe, creation14:55:10.2790820Z; successful enumeration began14:55:10.4260081Z | missing, start/counters null; row timestamp14:55:10.7506409Z |
|26, disposed | chrome.mojom.UtilWin /20932 | Parent9944, chrome.exe, creation14:55:27.1452480Z; successful enumeration began14:55:27.5888854Z | missing, start/counters null; row timestamp14:55:27.8466275Z |

Each PID occurs only in its one CDP/owned-row sample; neither occurs in an earlier or later retained CDP/owned row. The collector's source assigns `missing` in its ArgumentException catch, while access denial/unreadable exceptions have separate statuses. Both rows therefore strongly support **a process enumerated during the sample disappearing before its .NET counter/start read**, not an observed inaccessible or unaccounted LIVE process. No access-denied or unreadable state was recorded. This is a qualified interpretation from raw observations and code, not a newly recorded OS exit event.

The collector does not retain the exact failing operation/exception class in these missing rows, an exact OS exit timestamp or an opened handle for the transient identity. The row timestamp is established before its read, and enumeration itself spans an interval. Therefore this review does not claim an exact instant of death or a measured memory peak for either utility process. Their CIM PID+creation observations are retained separately from the eight .NET PID+start identities.

The concrete oracle problem is in `run-v2.mjs`: its incompleteRows predicate treats any selected currentOwnedPid lacking startUtc as incomplete, and cdpUnaccounted requires every earlier CDP PID to appear among aliveRows. These rules collapse a terminal missing-between-observations case into live-current ownership incompleteness. The safe conservative output is INCONCLUSIVE; the generic issue text does not establish that a LIVE process was inaccessible. This review does not rewrite the original booleans, oracle or verdict.

## Independently supported cleanup scope

Raw post-browser-close samples35,36,37 each contain the exact same set of **eight recorded .NET PID+start identities**, with every row explicitly missing, no alive rows, empty currentOwnedPids, successful enumeration and zero private sums. Their observation times follow the browser-close-returned action at14:55:37.098. This independently supports cleanup absence for those eight recorded identities at all three checks.

It does not retroactively repair attempt-1's NOT_MEASURED cleanup. It also does not turn the two utility processes, whose .NET start identities were never captured, into members of that eight-identity post-close check. Their earlier terminal-missing evidence is the separate qualified scope described above. No universal orphan-process or continuous-observation guarantee follows.

## Minimal prospective correction if another measurement is adjudicated

Retain attempt-2 and its INCONCLUSIVE result. To avoid repeating this exact method failure without weakening budgets, a new version should:

1. Retain the exact read stage, exception type and after-read UTC for each selected PID, together with the existing CDP observation and successful CIM PID/parent/creation identity. A missing-at-GetProcessById or confirmed exited-during-read transition must be distinct from denied/unreadable/live-unaccounted and from a PID with no corroborating CIM identity. A bounded fresh absence/identity check can supply explicit terminal confirmation where needed; a reused PID must not be adopted as the old identity.
2. Permit only that evidenced terminal transition to satisfy lifecycle accounting in **both** the missing-start and CDP-unaccounted checks. Keep all denied, unreadable, live-unaccounted, enumeration/CDP failures and unsupported missing cases INCONCLUSIVE. Do not fill a null utility counter with an invented value or claim its transient peak was captured.
3. Exercise the corrected classification with a narrow offline oracle check covering terminal disappearance and the retained blocking denial/unknown/reuse cases, then use the same unchanged budget/workload in at most the separately adjudicated versioned measurement. No silent retry or phase closure is authorized by this review.

This is a correction to asynchronous lifecycle accounting, not evidence that budget limits should be raised or process categories excluded. Actual memory has now been tested, replacing the former absence of measurement with measured-but-inconclusive evidence. A verified budget/whole-AUD-36 key is still unavailable. GPUVRAM, per-decoder attribution, physical-device tiers, Safari and field evidence remain outside the demonstrated scope.

### Execution Summary

- Policy: engineering-core
- Risk: High
- Status: NOT_VERIFIED
- Changed: Two independent actual-attempt review artifacts; original results/oracle/prior reviews untouched.
- Verified: All38raw sums, phase/action ordering, source/control/environment bindings, lifecycle rows and explicit eight-identity post-close absence.
- Limitations: Original budget verdict INCONCLUSIVE; transient utility counters/peaks and exact exit instants absent. FullAUD-36 remains unverified; no new run or release acceptance.
