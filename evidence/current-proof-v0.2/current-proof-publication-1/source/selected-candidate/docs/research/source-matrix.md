# Source selection matrix

Observed 2026-10-25. Full evaluation fields, inspected paths, strengths/weaknesses, constraints, ownership and verification methods are in [source-manifest.json](source-manifest.json). Upstream tests were inspected, not executed; their existence is not our passing evidence. No upstream implementation is bundled.

| Source / revision | Decision | Application |
|---|---|---|
| [Metics Media 10k-websites](https://github.com/meticsmedia/10k-websites) `b01a74dcd7bf1cfdc8448ed077f6d333fc329e40` | ADAPT | New web skill: creative, media, motion and regression modules |
| [Anthropic Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) `dbd4588f9e1033efb41dad4bef2f7947c8993d44` | ADAPT | Creative direction and anti-generic rubric |
| [Anthropic Skill Creator](https://github.com/anthropics/skills/tree/main/skills/skill-creator) `dbd4588f9e1033efb41dad4bef2f7947c8993d44` | ADAPT | Activation and benchmark evaluation |
| [Anthropic Web Application Testing](https://github.com/anthropics/skills/tree/main/skills/webapp-testing) `dbd4588f9e1033efb41dad4bef2f7947c8993d44` | ADAPT | Browser QA capability and readiness contract |
| [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli) `b1a5903c5b633b8c9f843ad7b629c2a78437040c` | INTEGRATE | Optional browser adapter |
| [Web Quality Skills](https://github.com/addyosmani/web-quality-skills) `afa8da942115f2961fdbfa80807ea0b232ff6c00` | ADAPT | Performance/accessibility reference and report fields |
| [Kensaurus Audit Accessibility](https://github.com/kensaurus/skills/tree/main/skills/audit-accessibility) `95c89e5da4376fd6e31b0a3156011275620f9f91` | ADAPT | Accessibility QA reference |
| [Impeccable](https://github.com/pbakaus/impeccable) `3671d50f0ac9a662ce0615e85a256110c9cd720b` | ADAPT | Creative direction and visual QA |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) `12af471f627f866411b4bd785b19646d3672784c` | ADAPT | Creative direction and visual QA |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) `d14efff8ed1faa4187f004f79926f428c8074ec7` | ADAPT | Design system |
| [Claude Design Skillstack](https://github.com/freshtechbro/claudedesignskills) `1da73febff0c3e1dfefc07f8a5ef8f7d1dfdb6cd` | DEFER | Optional motion implementation reference |
| [Google Stitch Skills](https://github.com/google-labs-code/stitch-skills) `0337446dadde6f8c94210444e2aa9d546126480f` | ADAPT | Design system extraction |
| [Vercel Agent Skills](https://github.com/vercel-labs/agent-skills) `063bee94c3f4df8453406c830b0a7df0f2860278` | ADAPT | Frontend implementation and motion |
| [Engineering Core](https://github.com/aydinogluomer-sys/engineering-core) `90a3c6ca3dbbff70b7c695e1fdc8e6343f28be97` | INTEGRATE | Selected engineering workflow, optional and separate |
| [Three.js](https://github.com/mrdoob/three.js) `5efce9dcb3b6d063e4e96772374ba4c5bcbe2626` | INTEGRATE | Conditional GPU implementation in target project |

## Selection and rights boundary

ADAPT means original domain implementation, not copied source. INTEGRATE means optional use of an existing project/tool interface, not a required package dependency. Direct Skillstack integration is deferred. Mandatory cinema, vendor/host/framework lock-in, aesthetic house-style bans, copied orchestration, implicit dependency downloads and unsupported award claims are rejected as requirements.

10k-websites has no explicit redistribution grant in the inspected tree. Vercel has per-skill MIT metadata but no root LICENSE/NOTICE in this snapshot. Neither is treated as blanket copying permission. Other inspected licenses are recorded by exact repository/path; no third-party code was copied, so this package does not purport to relicense those sources.

[Upstream gap audit](upstream-audit.md) and [design-source analysis](design-research.md) distinguish source-inferred defects from locally reproduced behavior. New code/tests demonstrate the new implementation, not that upstream has been patched.

## Feature traceability

| Feature | Concept sources | Owner | Expected benefit / verification |
|---|---|---|
| Whole-page direction and contextual anti-generic critique | Anthropic, Taste, Impeccable | Creative references | Subject specificity and restrained modes; independent scenario review |
| Tokens, scoped overrides and effective dials | UI UX Pro Max, Stitch | Design-system contracts | Preserve master direction; snapshot and scenario checks |
| Frame-aware media and continuity pilot | 10k concepts, browser API primary docs | Original runtime/media guide | Bounded seeks and useful fallbacks; unit and real-browser probes |
| Controlled regression and dependency invalidation | Impeccable/Taste evidence concepts; original implementation | quality.py/image_diff.py | Detect harmful local drift; mutation controls and PNG comparison |
| Browser interaction and evidence | Anthropic Webapp Testing, Playwright CLI | Original browser verifier | Actual states at six widths; injected failure controls |
| Accessibility and lab/field distinction | WCAG, web.dev, Web Quality Skills, Kensaurus | Quality reference | Correct criteria and separate manual obligations; no false certification |
| Conditional lifecycle/performance | Three.js, Vercel, source-gap findings | Motion/implementation guidance | Current stack and resource ownership; no forced framework |
| Independent use and co-use | User constraint; engineering-core ownership | Skill entrypoint/co-use reference | No dependency or copied governance; unchanged installed hashes |
