# Rendered quality, accessibility and performance

## Four distinct outcomes

Use evidence-linked 0–4 observations (0 broken/absent, 1 major issues, 2 usable with gaps, 3 strong, 4 exceptional within this brief). “Unobserved” is not zero and is not a pass. Report Creative Quality, UX Quality, Technical Quality and Verification Confidence independently; weights describe priorities and never cancel a blocking defect.

| Outcome | Suggested criteria and weights within this outcome |
|---|---|
| Creative | Brand specificity 25%, composition/type 25%, narrative/content 20%, imagery/continuity 15%, purposeful motion/polish 15% |
| UX | Clarity/journey 30%, interaction/feedback 25%, responsive usability 25%, accessible comprehension 20% |
| Technical | Functional behavior 30%, accessibility evidence 30%, performance 25%, resource/lifecycle reliability 15% |
| Confidence | Coverage/freshness 35%, direct browser/temporal evidence 30%, independent review 25%, reproducibility 10% |

Adapt weights to the brief before scoring and explain changes. Provide sample/state evidence and concrete findings per criterion. A weighted score is optional; qualitative evidence is mandatory for a consequential judgment. These are this skill's review heuristics, not Awwwards' judging system. [Awwwards' external criteria](https://www.awwwards.com/about-evaluation/) are independent and no award is certified here.

## Browser verification

For a consequential delivery, name the required route/state pairs, approved lock assertions and asset identities. `scripts/journey_check.mjs` accepts that task contract and emits separate observed coverage. Missing requirements are INCONCLUSIVE; failed focus/state/identity assertions are FAIL. A capture-health report does not close missing task coverage. A local copy fix does not need a heavyweight contract.

Derive scenarios from the visitor action: a material or finish choice remains visible beside its preview and carries into enquiry/confirmation; removing an acknowledged row moves focus to a meaningful surviving control; filters deliberately compose one, many and zero results. Check brief constraints such as a 900px single-screen dashboard with document geometry. A success message without the chosen state is incomplete evidence.

The journey runner resolves CSS variables through actual DOM styles and composes known solid alpha layers. Image/gradient/video, opacity/filter or unresolved canvas backgrounds produce INCONCLUSIVE. Text-color ratios do not replace rendered non-text contrast, manual review or a full accessibility assessment.

Exercise actual navigation, CTA, form validation, menu/dialog escape/focus restore, route changes and primary task states. Observe console/runtime errors, failed requests and horizontal overflow. Use controlled screenshots at 320, 390, 768, 1024, 1440, 1920 CSS px as applicable, plus relevant touch/DPR/orientation. Motion-heavy paths need playback and telemetry over time. A screenshot of an open menu does not prove its keyboard behavior.

An independent reviewer receives original requirements, approved contract, actual rendered implementation, current screenshots/temporal evidence, change surface and raw relevant checks. Request findings with severity, location/state, observation, impact and suggested correction. Review based only on builder prose is inconclusive. When unavailable, report the limitation and do not self-certify independence.

## Accessibility

Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) unless the user's standard is stricter. Verify keyboard access, focus visibility/order and non-obscuring, meaningful headings/landmarks, labels/errors, contrast, reflow/zoom, screen-reader semantics and reduced motion. Normal text generally needs 4.5:1 and qualifying large text 3:1; non-text criteria have their own requirements. Touch target criterion 2.5.8 has 24×24 CSS-pixel minimum/spacing and exceptions; choose larger usable controls where appropriate. Do not replace the standard with one universal contrast or target-size cutoff.

For meaningful moving media check pause/stop/hide, no harmful flashing and relevant captions/transcripts/audio descriptions. Decorative motion must not remove essential text. Automated tools identify some failures; manual keyboard, reading order, zoom and assistive-technology checks remain tracked separately. A passed axe scan is not conformance certification.

Manual task evidence names the tester, date, actual browser/device and assistive technology. On cinematic, editorial and dashboard routes, record keyboard completion, focus/reading order and 200%/400% zoom/reflow checks, including justified criterion exceptions. Record the screen reader's actual announcements and retry/empty-result behavior. DOM assertions and accessibility snapshots remain automated evidence; they are not screen-reader listening or physical-phone tests. Missing manual tasks stay NOT_RUN or UNAVAILABLE.

The full checkout's [manual task plan](https://github.com/aydinogluomer-sys/10k-websites/blob/main/docs/manual-acceptance.md) supplies concrete cinematic, editorial and dashboard journeys and a result format. Read it only when those manual/device scopes apply.

## Performance

[Google's Core Web Vitals](https://web.dev/articles/vitals) use LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 as good thresholds at the 75th percentile of applicable field visits. Report lab and field separately. A single Lighthouse run does not establish field INP or real-user success.

Set resource budgets from target devices/network, media and product needs. Record environment, cache, workload, baseline and candidate. Inspect main-thread work, layout shifts, asset bytes, decoding, long tasks, GPU allocation and leaks where relevant. Repeat noisy measurements under equivalent conditions. Test constrained network, reduced motion, missing media and actual device tiers when available. Never lower a valid approved budget to pass.
