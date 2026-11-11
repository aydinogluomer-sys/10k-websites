# Offline preparation and gated execution

`campaign.py prepare` registers balanced randomization and neutral labels without launching Codex. It refuses to replace an existing registration. The private schedule/map stays outside the repository and reviewer view. `freeze` copies the lean candidate using `scripts/distribution.py`, unchanged 479-file 0.1.1 baseline, original 19-file engineering-core, pinned Anthropic source, inputs, local React dependencies, media and complete current CLI folder. It records tool versions and byte hashes, source/config/catalog identities, parent source-freeze evidence and fresh project starting hashes. It invokes only `--version`, never a model. `run` is the sole live-model entry point and requires an independently supplied parent approval matching the freeze hash and campaign name.

All runs are serial under one cross-campaign exclusive lock. Every label gets one new process and its own initial project. The CLI uses the existing configured gpt-6.1-sol/medium and ChatGPT login; it passes no model/reasoning override, removes API-key environment variables and does not edit global configuration. All installed and discovered global skill paths are disabled through process-only configuration; selected frozen repo skills alone remain eligible. Any changed configuration, source, external tool bytes or global catalog closes admission. A copied complete CLI folder allows subsequent desktop auto-updates without changing the tool actually used. No credentials or user config are copied. Native binaries remain private workspace artifacts and are never redistributed.

The tested CLI0.167 exposes `multi_agent` as enabled by default. Each authoring/routing process explicitly disables `multi_agent` and `multi_agent_v2`; prompts prohibit another model, agent or nested Codex process. These common process-only constraints preserve one authoring context per label and the same configured model across arms. They do not change the user's persistent settings. This stage evaluates instruction use by a single author, not the potential benefit of a delegated team. The prospective amendment is copied and hash-bound with registration inputs before execution.

The 900-second authoring budget includes implementation and self-checks. Routing has an equal 150-second ceiling for each version. Preflight hashing time is outside those process budgets. Normal exit, output existence, partial/missing files, protected-input violations, functional acceptance, creative judgments, elapsed time and each visible token field are distinct. Neither an exit code nor `browser_probe.mjs` constitutes task acceptance. The helper captures initial, reduced-motion, no-JS and missing-media states plus representative forward/reverse/rapid scroll observations; it does not supply task-specific interaction or creative verdicts. Implementers and later UX review must exercise the actual selection/validation/retry/confirmation journey. Physical device, actual assistive-technology and external-provider claims remain outside this experiment.

Quota rejection, transport failure or protected-input mutation writes an immutable STOP record. No quality failure is retried. Already observed labels are never regenerated; interrupted traces stop continuation pending adjudication. A quota restart requires explicit allowance-reset evidence and a separately identified registration/attempt; removing STOP or replacing a failed label is not an allowed recovery. Partial output and original traces are preserved.

Native execution currently requires Windows process ownership. A gated Python launcher is assigned to an owned Job Object before it can start Codex; its ordinary descendants inherit the job. Every exit, including a clean completed turn, terminates remaining owned descendants and verifies zero active processes before continuation. Failure to establish or verify ownership stops admission; there is no parent-only success fallback. This prevents a normal preview server from overlapping the next trial and is not a hostile-code security boundary. Other operating systems are unsupported by this campaign runner. Provider `error`/`turn.failed`, nonzero exits, absent terminal completion and malformed trace lines stop the campaign even when the CLI process exits 0. A known, fully cleaned time-budget expiration remains a recorded timeout rather than a quality retry.

After authoring, `package` creates a separate sealed sanitizable reviewer view. It excludes skill snapshots, raw traces, private label map, process notes, timing/tokens and installed packages; it does not rewrite raw evidence. Check actual site code/content for unintended arm disclosure before assigning independent reviewers. Reviewers need equal access to the same local dependency environment when rendering React source. Capture build commands and rendered states against each immutable delivered-file manifest. Two separate perspectives review composition/design and UX/task behavior, fill `review-form.json`, state exposure/uncertainty, and seal judgment files before unblinding. They compare task/brief outcomes and disagreements; no aggregate score may conceal a blocking defect. Missing outputs remain in denominators. Use ordinal scores descriptively, retain cache-token distinctions, and compare co-use overhead separately for the narrow preservation brief and the two broad briefs. Three web-only first-repetition runs in the candidate arm form a scoped unfamiliar automated-implementer observation; no human-first-use claim is supported.

Run these deterministic checks from the repository. They launch only Python/Node fixtures, never Codex or a model:

```powershell
python -m unittest discover -s evals/repeated-v0.2/scripts -p test_harness.py -v
& "$env:USERPROFILE/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe" --test evals/repeated-v0.2/scripts/serve.test.mjs
```

On Windows the Node test may need local loopback connectivity outside the sandbox. It serves only synthetic bytes on 127.0.0.1; no external endpoint is fetched. Python test temporary files are confined to a disposable directory below these scripts because redirected AppContainer TEMP can reject child writes.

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
