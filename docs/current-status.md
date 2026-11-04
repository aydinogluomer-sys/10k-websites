# Current validation status

Updated 2026-10-30. Version 0.1.1, verified local candidate. The copy result is authoritative in [install.json](evidence/install.json); final ZIP/phase closure is recorded by the adjacent `10k-websites-completion.json` after packaging. No public release or deployment is implied.

| Scope | Observed result | Evidence |
|---|---|---|
| Research | 15 source/skill snapshots across 13 repositories, pinned revisions and licenses | [manifest](research/source-manifest.json) |
| Current mechanisms | 51 Python tests and 29 Node runtime tests PASS; skill, bundle and freshness validators PASS | [commands and input hashes](evidence/current/verification.json) |
| Current motion browser | Fresh Edge probe PASS at six widths, including reverse/rapid seeks, reduced motion, missing media and teardown | [current runtime](evidence/runtime/current-run.json) |
| General regression browser | 108 fixture contexts,48 scoped snapshot comparisons and 24 independent deployed-baseline comparisons | evidence/browser/test-summary.json; evidence/independent-review/final/browser-evidence.json |
| Independent hardening audit | Provider getter/prototype boundary, research-count wording and stale report findings resolved | [audit](evidence/release-audit/audit.json) |
| Native routing | 24 observed; strict 23/24. All 10 positive and 8 negative decisions correct; one architecture ambiguity disagreement retained | [coverage](../evals/native/coverage.json) |
| Independent co-use | Three actual implementations: local, standard, formal; actual skill reads, source/asset locks and independent browser evidence | ../evals/native/couse; formal-independent-addendum.json |
| Adversarial history | Original 23 PASS/1 FAIL/1 INCONCLUSIVE retained. Four affected runtime controls rerun; fresh actual-image/contract cases PASS | [original](../evals/campaign/results.json), [reconciliation](../evals/campaign/reconciliation.json) |
| Comparative pilot | 20 cells,16 real artifacts,4 no-output deadline failures; all 20 blind judgments sealed before unblinding | [comparison](../evals/benchmark/comparison.md), [seal](../evals/benchmark/blind-seal.json) |
| Pilot browser scope | 16 capture-health reports PASS,192 viewport/motion states,59 desktop interaction groups;48 preservation style/geometry pairs | ../evals/benchmark/status.json |
| Skill independence | No required core import, invocation, installation or state;19 original core hashes unchanged | [optional co-use](../references/co-use.md) |
| Higgsfield | Signed-in draft and exact one 0.125 credit approval observed; same-ID submission/receipt timed out, Assets showed 0 images; charge/asset unknown | [live status](evidence/higgsfield/status.json) |

Strict routing failures are not hidden. The unspecified architecture request was judged inactive rather than investigate. Five of eight negative decisions still read the complete skill body; decision accuracy is not evidence that the body was never loaded. Earlier pilot/frontmatter/native runs have different exposure and frozen snapshots.

The pilot has one trial per brief/arm, partial/time-limited outputs, account-window differences, shared-host memory/disk contention, observer retries, early staging I/O and Chrome patch drift. Ordinal dimensions and missing outcomes stay separate. It establishes descriptive observations, not causal superiority. Frozen benchmark/co-use snapshots predate later contract and provider-boundary hardening; exact identities remain in their records.

Physical devices/Safari, complete manual WCAG review, field Core Web Vitals, production framework/GPU integrations and real generative-media continuity remain project-specific unverified conditions. No API billing, additional purchase or external publication occurred. A mock is not a live provider. Offline skill completion does not certify the unresolved Higgsfield generation.
