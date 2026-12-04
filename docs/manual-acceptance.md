# Device and assistive-technology task record

This is a task plan, **not a completed test receipt**. All rows start NOT_RUN. Record observations against an exact source snapshot. A checked box or DOM assertion does not establish a screen-reader announcement. These references use fictional local content and transmit nothing.

Serve the full checkout on an authorized interface. Loopback works on this computer; a real phone needs an available device-preview route or device-local copy. Do not buy a device-cloud plan or expose a server publicly to fill a missing capability. Record tester/date, device model, OS/browser versions, touch/DPR/orientation and actual assistive technology/version. Exclude device serials, account IDs and unrelated personal data from a public report.

| ID | Route and task | Required observations |
|---|---|---|
| AX-K | `/examples/showcases/cinematic/`: use keyboard to choose material/finish, enter an invalid project name, correct it and prepare/download the local file | Visible, coherent focus; the preview, summary and actual downloaded text preserve the choice. Record the file-content check. |
| AX-S | Same route with system reduced motion, and separately with missing media | Understandable complete narrative, useful poster and CTA without empty long scroll. With an actual screen reader, navigate headings/landmarks/options and record validation/success speech. |
| YR-K | `/examples/showcases/editorial/`: filter to one result, open that article, save it, visit reading list and remove it; then search for no results | Matching title/content; useful one/zero-result compositions. Record reading order, actual count/empty/saved/removed announcements and next focus. Repeat fetch-error/retry using a controlled local failed articles request. |
| FD-K | `/examples/showcases/dashboard/`: select and complete a task, open New task, submit whitespace, create a long Turkish title, then refresh | Actual selected detail, validation, new row and announcements. Dialog contains keyboard navigation; Escape restores opener. Completion/refresh preserve a meaningful focus destination and newly created work. |
| FD-E | Same route: fail a refresh in the controlled local fixture, retry, then complete remaining open tasks | Last useful data remains, retry is reachable, focus/reading order stay coherent and final empty state offers New task. Record actual screen-reader speech, not only `role=status` markup. |
| ZOOM | Repeat each relevant primary task at actual browser **200% and 400% zoom**, plus text enlargement where supported | Record zoom controls and resulting CSS viewport. Inspect clipping, overlap, text/action loss and two-dimensional scrolling with applicable WCAG reflow exceptions. A narrow viewport or CSS font-size stress alone is not browser zoom. |
| DEV | On actual iOS/Safari and Android/touch, exercise relevant tasks above, portrait/landscape, real DPR and available constrained-network/resource settings | Keep device evidence separate from desktop emulation. Observe touch, orientation, scroll reversal, static/reduced-motion fallback and loading/error/retry. Identify unavailable resource measurements and reproducible defects. |

Keyboard, screen-reader listening, zoom and physical-device outcomes are separate fields. One may pass while another stays unavailable. An agent operating actual browser zoom identifies itself as the tester; that is not a human-user study.

Use the project's existing evidence folder with a new result filename. For each task record:

- Task/acceptance ID, source snapshot and tested asset hashes.
- Tester, UTC date, actual OS/browser/AT/device versions, viewport/DPR/orientation, zoom/network setting and cache/workload.
- Steps actually taken, expected behavior, observed content/focus/speech, `PASS`, `FAIL`, `NOT_RUN` or `UNAVAILABLE`, and evidence links where permitted.
- Finding, narrow correction and same-condition recheck. Retain failing receipts and original source/render when available.

Never fill an unexecuted row from expectations. Missing speech capture or device access remains explicit. These sampled tasks do not certify all future sites, field performance or complete WCAG conformance.
