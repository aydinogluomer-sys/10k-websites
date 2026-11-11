# AXIS desktop media laboratory

This optional full-repository reference probe measures the existing AXIS video, not an arbitrary site's performance. Use an existing Playwright package and browser. It does not install dependencies, call a provider or change the renderer.

Before launching, write a project budget JSON with `schema_version: 1`, `project: "AXIS reference"`, `limits` (metric names and finite nonnegative maxima) and `progressSamples` (12–60 progress values strictly between zero and one). Freeze the device/context and sample order; thresholds selected after observing a run are a new protocol, not a passing retry. Supported metrics are `mediaBytes`, `firstDecodedDataMs`, `seekPresentedP95Ms`, `seekPresentedMaxMs`, `longTaskMaxMs`, `longTaskTotalMs` and `decodedRgbaFrameBytes`. The last is an arithmetic frame-size proxy, not measured decoder/GPU memory.

```sh
node --test tests/media-budget/budget.test.mjs
node scripts/media_budget.mjs --out /absolute/new-attempt --budget /absolute/declared-budget.json --playwright /existing/playwright --browser /existing/chrome
```

Inputs and budget are copied before browser launch; output reuse is refused. Every sampled seek records the requested and actual callback media times. Forward, reverse and jump order belongs in the budget. The controller remains the only seek owner. A timeout stops the samples without a quality retry. The probe separately checks poster/content before the media response, static `performance=high` and reduced-motion paths without video fetch, missing-video failure, local form completion and teardown. A budget failure does not approve the rich route; it points to the already exercised static route.

These are desktop headless Chromium laboratory observations. Decode latency is not isolated from seek/scheduling/presentation. Long-task entries describe the page interval and do not prove causation. No physical phone, Safari, field timing, browser zoom, screen reader or process/decoder memory certification follows from this report.
