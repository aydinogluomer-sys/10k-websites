# Separate lifecycle-event capability adjudication

**A single temporary own-child feasibility probe is technically sound, conditional on separate root authority and actual registration/delivery.** It is a different capability unit, not a fourth browser-memory measurement. No subscription, process probe or browser was run here. Operational capability remains NOT_VERIFIED. Existing attempts remain INCONCLUSIVE and original AUD-36 remains NOT_VERIFIED.

## Concrete basis and limits

The independently read local Microsoft source `C:/Windows/System32/wbem/krnlprov.mof` (SHA256`f46526832e50f95e4e14e664a22655fd81340805b5995ff8cf1df766819124c2`) defines Root/CIMV2 Win32_ProcessStartTrace and Win32_ProcessStopTrace as extrinsic events from the WMI Kernel Trace Event Provider. Its description says system trace events are fired by the kernel logger through the event tracing API. Both inherit PID/parent/name; stop adds ExitStatus. This is a real event-source model distinct from periodic process enumeration. Installed schema text does not establish compiled-class registration, permission or actual delivery on this host.

The official class documentation supplied by the controller describes [ProcessStartTrace](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/krnlprov/win32-processstarttrace) and [ProcessStopTrace](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/krnlprov/win32-processstoptrace), including TIME_CREATED. That field is UTC FILETIME **event-generation time**, not exact .NET Process.StartTime. These classes have no private-memory peak field. Keep event-lifetime identity and .NET PID+StartTime as different evidence types; do not populate startUtc or missing counters from event metadata.

A delivered, unambiguous owned start+stop pair can establish an observed lifetime missed between CIM snapshots and corroborate departure before the relevant missing read. That is genuinely stronger than repeating absence lookups when CIM never observed a PID. It can address the identity/liveness gap for the declared observed-private-byte scope, while transient allocations remain unmeasured. It cannot excuse an actually live unreadable/denied process, recover private bytes or guarantee loss-free process observation.

## One minimal conditional probe

Use an already-known dedicated own controller PID and creation identity, kept alive for the entire probe. Before creating the target, register exactly two temporary local Root/CIMV2 queries for ProcessStartTrace/ProcessStopTrace filtered to that controller's ParentProcessID and the controlled child process name. Persist registration outcomes and timestamps. Registration acknowledgement alone is not delivery proof.

Create exactly one serial sub-second own child, shorter than the existing one-second census interval. Retain its returned PID, prepared executable/workload identity, and actual exit result. It can emit a harmless correlation marker, but do not persist process arguments. Predeclare one fixed bounded drain/deadline; no retry follows missing events or denial. No Chrome, media loading or memory workload is part of the probe.

Persist only the query filters, registration state/times, ProcessID, ParentProcessID, ProcessName, raw TIME_CREATED, its declared UTC conversion, local receipt/monotonic time, stop ExitStatus, own child return/exit result and cleanup outcomes. Preserve TIME_CREATED as an exact decimal string/UInt64 representation: its FILETIME value exceeds JavaScript safe-integer range. Never dump a whole WMI event object. Do not persist SID, SECURITY_DESCRIPTOR, arguments or unrelated events.

The feasibility gate requires an actual unique start+stop pair matching the one returned child PID and known controller lifetime/parent/name, valid event-generation ordering, and agreement with the actual child exit result. Arrival order may differ; preserve and assess source-time versus delivery-time order without inventing a pair. Duplicate/reused/unmatched events, ambiguous ordering, missing birth or stop, event errors or uncertain ownership remain INCONCLUSIVE. Permission/registration denial is UNAVAILABLE. Preserve the outcome and stop; do not widen filters or run another child automatically.

Finally unregister only the two owned source identifiers, remove only their queued/action-job artifacts and dispose any newly created own CIM session. Record their cleanup. No permanent __EventFilter/__EventConsumer/__FilterToConsumerBinding, global audit/WMI/UAC policy changes, manual global logger changes, service/driver/profiler installation or subscription of unrelated process history is proposed. A normal temporary subscription may still require permissions; none is assumed or changed here.

## What a successful probe would and would not establish

A direct-child success establishes bounded permission/delivery/lifecycle correlation for that one controlled filter on this host. It does not establish arbitrary Chrome subtree coverage or authorize another measurement. A future separately designed unit would need pre-birth readiness and an owned parent chain for each candidate; adding a descendant filter after its birth cannot recover a missed event. A completed old PID lifetime must not be borrowed for a later CDP candidate. Reuse, losses, source-time/observation-window mismatch or an unmatched/live/denied/unknown candidate must continue to block acceptance.

The future event lifetime must correlate unambiguously with the candidate CDP observation and missing read. Event-generation timestamps are not silently equated to creation timestamps or receipt timestamps, and an ambiguous/reused pair cannot repair an identity gap. Mere absence of a new start event cannot establish absence of PID reuse if the stream is incomplete. No old attempt can be retrospectively repaired by a new subscription.

If the single probe cannot demonstrate this bounded capability, record the missing event-delivery/identity capability and stop. Do not add a generic profiler, permanent consumer or larger budget. The present sampling-only memory unit is closed INCONCLUSIVE; no fourth run is authorized.

### Execution Summary

- Policy: engineering-core
- Risk: High
- Status: NOT_VERIFIED
- Changed: Separate capability-adjudication review/receipt; no implementation or subscription.
- Verified: Local Microsoft kernel-event schema and bounded evidence/ownership design against the actual no-CIM gap.
- Limitations: Permission/delivery not tested; event loss/order/reuse and subtree coverage remain actual gates. Events do not measure private-memory peaks or closeAUD-36.
