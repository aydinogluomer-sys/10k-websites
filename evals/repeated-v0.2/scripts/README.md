# Offline preparation and gated execution

`campaign.py prepare` registers balanced randomization and neutral labels without launching Codex. It refuses to replace an existing registration. The private schedule/map stays outside the repository and reviewer view. `freeze` copies the lean candidate using `scripts/distribution.py`, unchanged 479-file 0.1.1 baseline, original 19-file engineering-core, pinned Anthropic source, inputs, local React dependencies, media and complete current CLI folder. It records tool versions and byte hashes, source/config/catalog identities, parent source-freeze evidence and fresh project starting hashes. It invokes only `--version`, never a model. `run` is the sole live-model entry point and requires an independently supplied parent approval matching the freeze hash and campaign name.

All runs are serial under one cross-campaign exclusive lock. Every label gets one new process and its own initial project. The CLI uses the existing configured gpt-6.1-sol/medium and ChatGPT login; it passes no model/reasoning override, removes API-key environment variables and does not edit global configuration. All installed and discovered global skill paths are disabled through process-only configuration; selected frozen repo skills alone remain eligible. Any changed configuration, source, external tool bytes or global catalog closes admission. A copied complete CLI folder allows subsequent desktop auto-updates without changing the tool actually used. No credentials or user config are copied. Native binaries remain private workspace artifacts and are never redistributed.

The tested CLI0.167 exposes `multi_agent` as enabled by default. Each authoring/routing process explicitly disables `multi_agent` and `multi_agent_v2`; prompts prohibit another model, agent or nested Codex process. These common process-only constraints preserve one authoring context per label and the same configured model across arms. They do not change the user's persistent settings. This stage evaluates instruction use by a single author, not the potential benefit of a delegated team. The prospective amendment is copied and hash-bound with registration inputs before execution.

The 900-second authoring budget includes implementation and self-checks. Routing has an equal 150-second ceiling for each version. Preflight hashing time is outside those process budgets. Normal exit, output existence, partial/missing files, protected-input violations, functional acceptance, creative judgments, elapsed time and each visible token field are distinct. Neither an exit code nor `browser_probe.mjs` constitutes task acceptance. The helper captures initial, reduced-motion, no-JS and missing-media states plus representative forward/reverse/rapid scroll observations; it does not supply task-specific interaction or creative verdicts. Implementers and later UX review must exercise the actual selection/validation/retry/confirmation journey. Physical device, actual assistive-technology and external-provider claims remain outside this experiment.

Observer helper revision 4 compares the parsed exact local origin, including its port, rather than a URL prefix. It permits embedded data and same-origin object URLs, rejects foreign or credentialed object URLs and unsafe source schemes, and runs command-line work only on direct execution. Its guard can therefore be imported for pure regression tests without starting a browser. This is a bounded request policy, not an OS sandbox or task/quality acceptance.

Campaign policy 3 persists the original result and writes an immutable STOP after every timeout, including clean budget exhaustion. Quota rejection, provider/trace or transport failure, protected-input mutation and unverified cleanup also stop continuation. A clean timeout retains its missingness and timing observations; it is not fabricated into a provider error. No quality failure is retried. Already started labels are never regenerated, and stopped phases do not resume. A separately identified attempt requires fresh read-only allowance evidence, whether from a natural window renewal or a user-performed reset, plus current source/resource admission and exact parent approval. Allowance availability or evidence of a user reset does not authorize the assistant to reset an account, spend reset credits or purchase capacity. Removing STOP or replacing a failed label is not recovery; partial output and original traces remain preserved. This policy neither detects nor prevents host sleep, and measured overruns are not subtracted from trial time.

Native campaign execution supports the Windows ownership backend only. Ownership helper revision 5 assigns a gated Python launcher to an owned Job Object before it can start Codex; ordinary descendants inherit the job. It retains successfully assigned launcher handles and handles from an exact-job current-member snapshot, bounded to a union of 4096 retained members. Every exit, including clean completion, attempts mandatory job termination. Verification requires empty job accounting and every required retained handle signaled within one shared 10-second monotonic deadline beginning before capture. Current capture drift, membership/API/wait/deadline errors block verification. Capture errors cannot skip termination or final close attempts; every owned handle close is attempted despite an earlier close error, and final-close errors block caller continuation even after a successful drain.

This evidence covers retained assigned/current members; uncaptured historical descendants remain `NOT_ESTABLISHED`, and file-deletion availability remains unmeasured by the ownership helper. It is process housekeeping, not a hostile-code sandbox or an all-process/kernel-reference guarantee. Earlier sharing-locked temporary-file failures remain historical evidence with unknown cause; later passing checks do not establish their cause or retroactively repair them. Provider `error`/`turn.failed`, nonzero exits, absent terminal completion and malformed trace lines still stop the campaign, including when the CLI exits 0. Observer revision 4 and ownership revision 5 leave policy 3, the original 900/150-second ceilings and recorded outcome strata intact.

After authoring, `package` creates a separate sealed sanitizable reviewer view. It excludes skill snapshots, raw traces, private label map, process notes, timing/tokens and installed packages; it does not rewrite raw evidence. Check actual site code/content for unintended arm disclosure before assigning independent reviewers. Reviewers need equal access to the same local dependency environment when rendering React source. Capture build commands and rendered states against each immutable delivered-file manifest. Two separate perspectives review composition/design and UX/task behavior, fill `review-form.json`, state exposure/uncertainty, and seal judgment files before unblinding. They compare task/brief outcomes and disagreements; no aggregate score may conceal a blocking defect. Missing outputs remain in denominators. Use ordinal scores descriptively, retain cache-token distinctions, and compare co-use overhead separately for the narrow preservation brief and the two broad briefs. Three web-only first-repetition runs in the candidate arm form a scoped unfamiliar automated-implementer observation; no human-first-use claim is supported.

Run these pure regression controls from the repository with Node on `PATH` and Python 3.12 or 3.14. They use URL/import checks and deterministic fake kernel APIs, without a browser or native Windows calls:

```powershell
node --test evals/repeated-v0.2/tests/browser-origin.test.mjs
python -m unittest discover -s evals/repeated-v0.2/tests -p test_native_owner_waits.py -v
```

The original harness suite includes real owned synthetic Python processes and requires Windows. It never launches Codex or a model:

```powershell
python -m unittest discover -s evals/repeated-v0.2/scripts -p test_harness.py -v
```

CI runs the observer controls in the existing Node 22/24/26 and Python 3.12/3.14 core matrix. Its Windows Python 3.12/3.14 job runs the fake-kernel controls and preserves the original harness suite. These configured jobs are not evidence that hosted CI has run or that the native backend supports other operating systems.

The existing server integration check separately requires working local loopback connectivity:

```powershell
node --test evals/repeated-v0.2/scripts/serve.test.mjs
```

It serves synthetic bytes on 127.0.0.1 and fetches no external endpoint. A denied connection remains a failed or unavailable integration check, with no automatic retry or permission change. Python harness temporary files remain disposable directories below these scripts because redirected AppContainer TEMP can reject child writes. Test or documentation changes grant no model/runtime, source-privacy, hardware/device/AT, grading or release acceptance.

Remaining commands, from this repository (paths are explicit in the private handoff):

```powershell
python evals/repeated-v0.2/scripts/campaign.py --work '<private-evaluation-directory>' prepare
# Only after the parent freezes the final creative/instruction/runtime source:
python evals/repeated-v0.2/scripts/campaign.py --work '<private-evaluation-directory>' freeze --workspace '<shared-workspace-root>' --cli '<current-native-cli>' --parent-source-freeze '<parent-freeze-manifest>'
# Only after the parent approves the exact resulting freeze SHA:
python evals/repeated-v0.2/scripts/campaign.py --work '<private-evaluation-directory>' run --campaign routing --approval '<parent-approval-json>'
python evals/repeated-v0.2/scripts/campaign.py --work '<private-evaluation-directory>' run --campaign authoring --approval '<parent-approval-json>'
python evals/repeated-v0.2/scripts/campaign.py --work '<private-evaluation-directory>' package
python evals/routing-v0.2/analyze.py --work '<private-evaluation-directory>' --out '<new-private-routing-analysis-json>'
```

The parent approval is a concrete authorization record, not a generated fixture. Required fields are `status: APPROVED_FOR_EXECUTION`, the actual `freeze_sha256`, authorized `campaigns`, `approved_by`, and `approved_at_utc`. No approval file is supplied with preparation. A changed brief, instruction, runtime or oracle requires a new registered version and cannot retroactively repair completed trials.
