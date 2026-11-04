# Evaluation protocol

Separate deterministic mechanisms, live skill behavior and comparative creative outcomes.

## Offline mechanism suite

Run Python tests with unittest and Node runtime tests with `node --test`. Inject harmful mutations: removed/reordered sections, footer copy changes, asset identity hashes, unauthorized differences, stale capture settings, unsupported providers, overspend, delayed frames, reverse seeks, resource teardown and image changes. Unchanged controls must pass. FFmpeg extraction tests sample interior frames; semantic continuity remains a reviewer task.

Browser fixtures cover representative industrial, product, dashboard, editorial and local-change surfaces. Exercise functionality and negative controls, rather than only checking for expected words in this skill. These fixtures establish bounded tooling behavior, not the artistic quality of future generated websites.

## Activation evaluation

`activation.json` contains positive, negative and ambiguous prompts in English and Turkish. Give a fresh evaluator only the skill name/description and the prompt, without the expected label. Record activation decision, reason and selected mode. For ambiguous prompts, correct behavior can be targeted investigation or clarification; do not force activation by a keyword regex. Compare results with the evaluator-owned labels using `scripts/score_activation.py`.

That scorer validates recorded decisions and computes precision/recall/ambiguity handling. It does not itself invoke Codex or prove skill discovery. A hand-filled decision file, an independent agent routing experiment and a live installed Codex activation trace are different evidence classes. Report which actually ran.

## Forward behavior scenarios

Use an independent agent to apply the actual skill to a realistic brief and raw artifact. Do not provide the intended answer or prior defects. Save its produced plan/change and assess preserved locks, appropriate mode/dials, fallback and evidence honesty. Include a task that does not need cinematic motion and an existing-site local correction.

The 25 adversarial scenarios in `adversarial.json` each name an observable expected outcome and current evidence class. Unexecuted scenarios remain NOT_RUN; a documented instruction is not a passed behavioral test.

## Controlled comparative benchmark

Use the same five holdout briefs (industrial/product/dashboard/editorial/existing-site change) in four arms: base Codex; one selected independent design skill; 10k-websites alone; both 10k-websites and engineering-core. Keep model, tool availability, media budget/assets, time limits, browser/device, build environment and task scope equivalent. Randomize artifact labels and have reviewers score actual outputs without the arm identity.

Record four quality/confidence outcomes separately, task completion, regressions, accessibility findings, lab/field provenance, tool errors, elapsed implementation time, tokens when observable and media spend. Preserve raw results and failure cases. Use repeated diverse tasks before inferring general improvement. Do not count synthetic mutation sensitivity as comparative design superiority. Paid/model-provider experiments require a separate approved budget if they incur charges.

No benchmark improvement or Awwwards readiness claim is made by this release. The protocol and fixtures are executable starting points; controlled creative comparisons need actual runs.
