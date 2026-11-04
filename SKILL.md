---
name: 10k-websites
description: Design, build, improve or visually audit distinctive production websites, from editorial and product sites to cinematic scroll experiences. Use for art direction, responsive design systems, purposeful motion, media continuity and approved-design regression protection. Exclude backend-only work and generic code maintenance.
---

# 10K Websites — Creative Web

Create a site with a specific identity, a clear visitor journey and reliable interactions. “Awwwards-style” is an ambition for craft, not an award claim or a requirement to animate every page. This is an original implementation informed by source research; it does not bundle the upstream Metics Media engines.

## Start with the actual task

Read the brief, existing code, brand assets and accepted decisions before choosing a style or framework. For existing sites, extract before redesigning. Preserve the user's stack, content, approved layout and current authorization. Research current external APIs before using them. Ask only for missing decisions that materially affect the result; continue independent work while waiting.

Choose the closest mode; combine modes only where the task needs it:

| Mode | Primary outcome |
|---|---|
| Cinematic | Brand narrative, measured media/text choreography, graceful static alternative |
| Editorial / portfolio | Typography, curated imagery, composition and restrained transitions |
| Product / commerce | Product identity, comparison, purchase clarity and complete interaction states |
| SaaS / dashboard | Information density, task clarity, data states and accessible controls |
| Existing-site enhancement | A scoped change with unrelated approved surfaces preserved |
| Creative audit | Read-only findings and evidence; implementation only if requested |

Set experimentation, motion, density and performance sensitivity to low/medium/high when consequential. Translate each setting into an implementation choice using [creative direction](references/creative-direction.md). Do not create decorative metadata with no effect.

## Working sequence

1. **Establish direction.** Define audience, visitor action, brand premise, full-page narrative, composition and asset strategy. Explore distinct directions when uncertainty warrants it; a local fix does not need three concepts. Read [creative-direction.md](references/creative-direction.md).
2. **Capture the design contract.** Extract or establish semantic tokens, component states and responsive compositions. Record approved decisions separately from proposals. Read [design-system.md](references/design-system.md) and, for accepted work, [regression.md](references/regression.md). When producing records for the bundled tools, read their [input contracts](references/tooling.md) and validate the actual files before delivery.
3. **Prove the difficult part early.** Build a representative composition or interaction at desktop and phone sizes before producing expensive dependent media. For cinematic work read [media-production.md](references/media-production.md) and [motion.md](references/motion.md); otherwise skip those paths.
4. **Implement the complete visitor journey.** Finish the lower sections, navigation, footer, loading/empty/error states and real CTA behavior with the same craft as the hero. Match the project stack; use the smallest adequate motion technique. Read [implementation.md](references/implementation.md) for static/React and optional WebGL paths.
5. **Inspect rendered behavior.** Exercise relevant routes, keyboard, touch-sized layouts, media failure and reduced motion. Read [quality.md](references/quality.md). Use existing browser tooling; [tooling.md](references/tooling.md) describes the bundled optional helpers.
6. **Fix evidenced gaps individually.** Track each finding with surface, evidence, severity, intended correction and recheck. Recheck affected dependencies after the final edit; preserve unrelated evidence. Use independent creative review for consequential direction/motion changes when available. Do not turn builder self-review into independent approval.

## Design invariants

- Every section advances comprehension, evidence, interaction or conversion. No fixed section count or house-style blacklist.
- Typography, spacing, imagery, motion and copy should belong to this brand. Apply anti-generic checks as contextual judgments with examples, never font/color bans.
- A proposal is not an approved baseline. Preserve section order, product identity, copy, mobile composition and other approved locks unless current user direction authorizes the affected change.
- Drive frame-linked typography from presented-frame metadata when supported. Scroll targets are not proof of displayed frames. Declare and test the lower-confidence fallback.
- Reduced motion, missing media and constrained devices receive complete useful compositions. Essential content and actions remain in semantic HTML.
- Automated accessibility, screenshot differences and performance results are evidence for their measured scope; none certifies artistic quality or full accessibility.
- Do not invent business claims, provider capabilities, exact costs, review approvals, benchmarks or deployments. Generation follows the user's actual authorization: a metered spending allowance or task-scoped use of an existing subscription entitlement. Preserve subscription-only maximum-quality preferences without imposing a numeric API budget. Additional purchases and overage require separate authority.

## Independent use and optional co-use

This skill runs alone. It does not install, import, invoke or require engineering-core, its files or its state. It owns creative direction and specialist web mechanics. When both skills are selected for a site, use engineering-core's existing process for cross-cutting engineering decisions and feed it this skill's domain evidence. Do not create another orchestrator, completion authority or duplicate ledger. See [co-use.md](references/co-use.md) only when using both.

## Finish with evidence

Report the actual changed experience, relevant browser/visual checks, fixed and remaining findings, and explicit limits. Keep Creative Quality, UX Quality, Technical Quality and Verification Confidence separate. Stop aesthetic iteration when concrete findings are resolved; do not keep redesigning approved work. Never report an external award, live-provider integration, full benchmark superiority or deployment without direct evidence.

Maintainers: [tooling](references/tooling.md), [evaluation protocol](evals/protocol.md), [research](docs/research/source-matrix.md), [current status](docs/current-status.md).
