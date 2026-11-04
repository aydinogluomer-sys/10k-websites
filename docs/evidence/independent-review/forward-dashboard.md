# Forward application: incident triage dashboard

Evidence class: independent-agent-forward-plan. This is a concrete scoped implementation and acceptance strategy, not a built dashboard, a WCAG conformance claim or a creative-quality certification.

Request: “Build a SaaS ops dashboard for incident triage, high information density, no video, keyboard operable, strong empty/error states.” No actual codebase, authentication system, live incident API, brand assets or incident schema was supplied. Inspect an existing project first; preserve its framework/router/data conventions. If it is an empty project, use semantic HTML/CSS with the smallest adequate state layer, rather than adding React or a large UI library by default. Treat all sample data as fixtures.

Mode: SaaS/dashboard. Primary user is an on-call operator deciding what needs action and what to do next. Dials: experimentation low (familiar information hierarchy), motion low (focus and state feedback only), density high (compact row/table grouping and progressive detail), performance sensitivity high (static-first shell, bounded render work, no video/GPU effect). Distinctiveness should come from task-specific incident hierarchy, severity grammar, typography and useful state feedback.

Use a compact app shell with incident queue, operational scope/time context, filter/search bar and detail region. The queue columns are incident title/ID, severity, status, affected service, owner and updated/elapsed time. Use text plus shape/icon for severity; color alone cannot carry meaning. Sort by an explicit stable priority rule and show the active sort. Expose acknowledged/resolved actions with clear outcomes and recoverable pending/error states. On wide screens show queue and detail side by side; below the measured content threshold show queue then a dedicated detail view with a Back to queue action that restores focus and filter/scroll state. Do not convert data rows into generic promotional cards or hide critical service/severity information on phone.

Deliver one complete local triage flow first: search/filter queue → open incident → inspect service impact and timeline → acknowledge/assign to fixture self → see success/status update → return to queue. A real backend/auth/authorization system is a separate integration requirement. In fixture mode use explicit local/demo labeling; actions update local fixture state and do not pretend to notify an on-call engineer. No paid generation, external publication or external messages are part of this implementation.

Establish semantic tokens for surface, raised surface, text/muted, border, focus, action, severity and status; choose a readable UI typeface already available and tabular numerals for comparable timestamps/counts. Keep row heights compact without shrinking body copy below the project's acceptable scale. Use actual content lengths to set grid columns and truncation; expose full title in detail. Empty, failure and loading layouts retain the shell and primary navigation.

State contract:

- Initial loading: bounded skeleton or textual loading state, no fake incident counts, and accessible status announcement without repeatedly stealing focus.
- No incidents: “No active incidents” with current scope and useful next action; distinguish healthy zero state from missing data.
- No filter results: show current active filters and a Clear filters action; preserve the typed query.
- Initial fetch failure: clear error/retry state with timestamp/context where known. Do not render an empty queue that implies no incidents.
- Refresh failure with cached data: retain rows, mark them stale with last successful refresh time and provide retry. Avoid silently replacing known data.
- Action pending/error: disable only the affected action, prevent duplicate submission, preserve operator input and provide a retry path. On success announce the specific updated incident state.
- Detail missing/permission failure: retain a path back to the queue; do not expose information the actual authorization system withholds.

Implement semantic table/links/buttons before custom keyboard shortcuts. Standard Tab/Shift+Tab reaches all actions in logical order, Enter/Space activates controls, Escape closes an actual popover/dialog and restores focus, and focus remains visible/non-obscured. Only add custom shortcuts with discoverable help and input-field protection. Prefer a native select for simple filters; if a custom combobox is actually justified, implement and test the full applicable interaction pattern. Avoid an ARIA grid merely to make rows clickable; incident titles can be ordinary links.

Acceptance:

- Keyboard-only operator completes the full fixture flow and retry paths at desktop and 390px without a pointer. Focus returns to the originating incident link when detail closes/Back is used; no focus trap or hidden focused action occurs.
- Exercise loading, healthy zero, filter-zero, first-fetch error, stale-refresh error, acknowledgement success/error, long title, missing owner and missing detail with controlled fixture data. Capture actual outcomes, not just screenshots of static labels.
- At 320, 390, 768, 1024 and 1440 CSS px, tasks remain usable without whole-page horizontal overflow. A genuinely wide data table may use a labelled local scroll region if critical context and keyboard access remain available. Test 200% zoom and content expansion.
- Confirm meaningful headings/landmarks, programmatic labels, visible focus, text/non-text contrast appropriate to WCAG 2.2 AA, status/error announcements and readable severity without color. Track screen-reader checks separately from automated checks.
- No video asset, video runtime, auto-playing motion, ornamental chart or unnecessary motion library is added. Reduced motion retains the same task flow.
- Set a measured project/device resource budget, use finite representative incident data (for example 200 local fixtures), inspect input/sort/filter responsiveness and only add virtualization if profiling demonstrates need; preserve accessible navigation if added. Do not claim field INP from a local lab run.
- Review the complete queue/detail/error states against the original brief, with original requirements and rendered artifacts given to an independent reviewer. Report creative, UX, technical and confidence observations separately; unresolved functional/accessibility blockers cannot be averaged away by a visual score.

The skill supplies the information design, responsive composition and domain evidence. It runs alone; optional engineering-core co-use should share the project's existing evidence record without another approval loop or ledger.
