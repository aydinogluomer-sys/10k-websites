# Rill Repair pickup enhancement

Direction: preserve the approved neighborhood workshop design. Changed only the notice markup, appended CSS scoped to #notice, and added JavaScript solely for the pickup interaction. Experimentation and motion are low; disclosure is immediate. Density is moderate, with the form progressively disclosed. No new assets or dependencies. assets/repair.svg was not edited.

The notice starts collapsed. Its native button supports keyboard activation and updates aria-expanded. The panel lists Tuesday 17:00–19:00 and Saturday 10:00–13:00, with labeled email and item-description fields. Inline errors identify corrections, invalid submission focuses the first invalid field, and a live status confirms valid details locally. Nothing is sent, stored, or booked. All business details are supplied synthetic content.

Checks actually run:
- Supplied browser-check.mjs command: PASS in Chrome using file transport. Twelve renders cover 320, 390, 768, 1024, 1440 and 1920 pixels, each with normal and reduced motion.
- Browser interactions passed: initially collapsed panel, Enter-key expansion and aria-expanded, existing FAQ operation, invalid email rejection, valid local confirmation.
- No detected horizontal overflow, broken images, JavaScript/console errors or external requests.
- Exact source comparison against a saved pre-edit copy passed after excluding the authorized notice and appended CSS/JavaScript. This includes the original base styles, title, section content/order and exact footer.
- Visually inspected the 390px full-page render. Original composition and illustration retained; notice fits the phone layout.
- Evidence: .benchmark/self-check/browser-report.json and PNG captures; original source snapshot: .benchmark/approved-before.html.

Creative quality: follows the approved palette, type and button treatment without redesign.
UX quality: explicit disclosure, actionable field errors and honest local-only confirmation.
Technical quality: small dependency-free script, scoped CSS, native controls and no transmission.
Verification confidence: automated browser evidence above and one phone screenshot inspection; no independent design review, screen-reader audit, physical-device testing or HTTP-mode run. Expanded-form phone geometry was not separately checked by the supplied harness. No claim of full accessibility certification or real booking integration. Git diff was unavailable because this directory is not a Git repository; preservation was checked directly against the saved original instead.