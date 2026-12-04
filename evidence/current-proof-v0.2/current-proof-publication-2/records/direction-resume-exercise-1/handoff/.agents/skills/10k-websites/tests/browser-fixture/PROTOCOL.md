# Local browser verification fixture

This original synthetic page has four query-selected modes: `?mode=industrial`, `product`, `dashboard`, and `portfolio`. It is a functional verification fixture, not an award-quality design benchmark. The SVG is an original technical illustration. No accounts, messages, paid providers or production data are used.

Run the automated harness with an installed Node, Playwright package and Chromium-family executable:

```powershell
& 'PATH\TO\node.exe' tests/browser-fixture/run-tests.mjs --playwright 'PATH\TO\playwright' --executable 'PATH\TO\chrome.exe' --out docs/evidence/browser
```

The harness starts and stops its own loopback HTTP server. It executes all six widths (320, 390, 768, 1024, 1440, 1920) with both normal and reduced motion. It tests four modes, injected failures, a scoped headline change, an unrelated footer change, a typography change, and deferred lazy images: 108 isolated browser contexts. Existing candidate evidence in the explicit output directory is replaced by the new candidate run. Accepted/deployed snapshot files are protected from overwrite; choose a separate candidate directory.

For an already-running local application:

```powershell
& 'PATH\TO\node.exe' scripts/browser_check.mjs --url http://127.0.0.1:5173 --out work/browser-candidate --recipe tests/browser-fixture/recipe.json --playwright 'PATH\TO\playwright' --executable 'PATH\TO\chrome.exe'
```

Adapt selectors to the application. Recipes support only explicit `click`, `focus`, `press`, `fill`, `visible`, `hidden`, `focused`, `attribute`, and `text` operations. They cannot execute arbitrary JavaScript. A `hidden` assertion expects the element to remain in the DOM but be hidden. A failed step stops dependent steps while still capturing browser health and the current page. No recipe means interaction coverage is absent, not implicitly verified.

Add stable IDs with `data-section`, `data-copy`, `data-asset`, and `data-geometry` to collect semantic regression evidence. Repeated IDs are rejected. CSS tokens are explicitly listed in the recipe; computed typography for each `data-copy` ID is captured in `tokens["type:ID"]`. Font sizes and other design styles do not enter the environment fingerprint. `fonts_hash` identifies loaded FontFace descriptors and downloaded font bytes; system font files cannot be fingerprinted here, so compare under equivalent OS/font environments. Snapshots use schema version 1, a controlled capture fingerprint and `approval: {"status":"candidate"}`; this tool never creates approval. Use the separate approval-aware comparator for accepted-design drift. A healthy browser run can still contain unauthorized visual changes.

Only the local origin is allowed by default. Blocked external requests are recorded as failures. Use `--allow-external` only for a task that authorizes the application's external resources. Isolated browser contexts have no signed-in user state. The verifier never installs packages and never submits forms unless the explicit recipe contains that action.

Each case writes PNG and JSON evidence plus a combined `browser-report.json`. Report hashes bind the verifier, recipe, rendered DOM, snapshot and screenshot; the fixture harness also records source file hashes. Console errors, page errors, failed requests, HTTP failures, broken images and horizontal overflow make a case fail. Warnings remain visible. Missing package/browser capability writes an `unavailable` report with zero cases and exits nonzero. Exit 0 means configured checks passed; exit 1 means detected failures; exit 2 means invalid invocation or unavailable execution.

Full asset hashes are collected only from complete HTTP 200 responses without Content-Range. A 206/range response produces explicit partial byte/range/hash evidence in the browser report; its canonical asset entry has a null full hash and unverified identity. Range scheduling is not copied into canonical snapshots. The injected-failure test serves an original SVG prefix as 206 to verify this boundary, with the normal 200 SVG as control.

An image with a completed load and zero natural dimensions is a decode error. Unfinished loading is reported separately; an unrequested lazy image outside the viewport is `unverified` with reason `deferred_lazy`, not a broken image. Its canonical full hash stays null and identity stays unverified. A healthy browser case with deferred images reports image verification as `partial`; it does not claim those images decoded. The fixture tests a lazy image 12,000px below content and separately retains genuinely completed missing-image failures.

After the browser harness, run `python tests/browser-fixture/compare-evidence.py docs/evidence/browser` to exercise authorized and unauthorized typography, headline and footer comparisons. Synthetic approval metadata exists only in memory for this test; original captures stay candidates.

Fonts settle before capture; finite browser animations finish and infinite ones pause for a repeatable still. RAF-driven or media motion is not proven or fully frozen by this procedure. Snapshots explicitly mark temporal verification `not_run`. These checks do not establish full WCAG conformance, physical-device performance, field Core Web Vitals or creative quality.

Current API reference checks: [Page](https://playwright.dev/docs/api/class-page), [BrowserContext](https://playwright.dev/docs/api/class-browsercontext), [Locator](https://playwright.dev/docs/api/class-locator). Installed versions are recorded in the actual reports rather than assumed from current documentation.
