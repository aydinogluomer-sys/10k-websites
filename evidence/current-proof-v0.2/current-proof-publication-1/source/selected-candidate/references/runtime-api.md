# Optional motion and media runtime

These original ES modules are reference implementations, not a universal site framework. Copy them only when the chosen design needs their behavior. They neither import engineering-core nor require an animation library. Ordinary sites can use CSS and framework-native lifecycles.

## Scroll-linked video and typography

`assets/runtime/scroll-video.mjs` exports `createScrollVideo(options)` and `createTimeline(keyframes)`. Use one controller per video and one scroll authority. The controller pauses the video; no other code may write its `currentTime`. It never calls `play()` or hijacks scrolling.

Provide `video`, a static media `fallback`, and `onFrame`. Keep headings, body text, links and controls in semantic HTML outside the video and fallback. The fallback should be usable before JavaScript loads; start with `<video hidden aria-hidden="true" muted playsinline preload="metadata">` and a visible static image. Give meaningful imagery an appropriate alternative. Hiding the decorative film must never hide the conversion action.

```js
import { createScrollVideo, createTimeline } from './runtime/scroll-video.mjs';
const sample = createTimeline([
  { time: 0, x: 0, opacity: 1 },
  { time: 2, x: 24, opacity: 1 },
  { time: 4, x: 0, opacity: 1 },
]);
const scene = document.querySelector('.scene');
const heading = document.querySelector('.scene-heading');
const controller = createScrollVideo({
  video: document.querySelector('video'),
  fallback: document.querySelector('.static-media'),
  getProgress: () => {
    const rect = scene.getBoundingClientRect();
    return -rect.top / Math.max(1, rect.height - innerHeight);
  },
  onFrame: ({ mediaTime, source }) => {
    const { x, opacity } = sample(mediaTime);
    heading.style.transform = `translateX(${x}px)`;
    heading.style.opacity = opacity;
    // Persist `source` with evidence; fallback timing is less precise.
  },
  onState: ({ mode }) => {
    if (mode === 'fallback') {
      heading.style.transform = 'none';
      heading.style.opacity = '1';
    }
  },
});
// Framework effect/route cleanup:
// controller.dispose();
```

`getProgress` is read once per scheduled animation frame after scroll, resize or orientation changes. It must only measure geometry; avoid writes in that callback. Call `refresh()` after content/font/layout changes that do not emit those events. Without `getProgress`, call `setProgress(number)` explicitly; finite values clamp to [0, 1]. Do not mix automatic and explicit progress control.

The latest requested progress replaces earlier requests. At most one seek is in flight and one new target is retained; the next seek starts after `seeked`. Default range is 0 to duration minus 1 ms, keeping the endpoint inside the resource; optional `startTime`/`endTime` select a smaller range. The controller assumes a finite, non-live timeline. `toleranceSeconds` defaults to 0.025 and `seekTimeoutMs` to 5000. Tune from measured decoder/keyframe behavior rather than lowering expectations to pass a test.

With `requestVideoFrameCallback` and its cancellation API, `onFrame` receives the compositor callback's `mediaTime`, `presentedFrames`, `expectedDisplayTime`, normalized range progress and `source: 'presented-frame'`. Raw scroll and `seeked` never drive typography in this mode. This API is a best-effort composition signal; it can arrive a vsync late and is not proof of a photographed screen pixel. Declare the acceptable synchronization tolerance in each motion specification.

Without that API, `seeked` and `timeupdate` emit `source: 'media-time-fallback'` only when data is available and seeking has ended. This uses `currentTime`, not a measured presented frame. A strict frame-synchronized design should select a complete static alternative or separately validated image-sequence approach on that browser. Do not relabel fallback timing as frame-accurate.

Reduced motion, media error, rejected seek and seek timeout select the visible static media. `onState` must reset any typography transforms for the fallback. Changes to the reduced-motion query are observed. `emptied` invalidates old callbacks and shows static media while the new resource loads. Call `refreshMedia()` after explicitly replacing a failed source, then allow metadata/data events to resume. `dispose()` cancels RAF, video callbacks, timers and listeners, pauses the video and restores the original media visibility; call it before removing the scene. Layout, WebGL and resources outside this module still need their own cleanup.

`createTimeline` copies strictly increasing keyframes with identical finite numeric channels. Its returned sampler uses piecewise-linear interpolation and clamps before/after the timeline. It is deterministic for reverse scrolling and arbitrary jumps. It does not infer camera tracking, occlusion or projection. Nonlinear easing, perspective tracking and complex typography require a separate measured specification and tests.

## Offline media provider contract

`assets/runtime/media-provider.mjs` exports `ProviderError`, `MockMediaProvider`, and `BudgetLedger`. The mock makes no network requests and produces no image/video bytes. `mock://` results are test metadata only. OpenArt and Higgsfield live integrations remain unverified; inspect their actual current authenticated interface before writing an adapter. Do not invent compatible APIs, camera controls, prices or cancellation support.

Adapter surface:

| Method | Required behavior |
| --- | --- |
| `discoverCapabilities()` | Return supported kinds/features, constraints, cancellation support, billing unit and whether the adapter is live. |
| `estimateCost(request)` | Return a quote or bound, billing unit, and whether the estimate is binding. A missing quote is unknown, never zero. |
| `generateImage(request, {idempotencyKey})` / `generateVideo(...)` | Validate advertised features; return a queued job. No silent model/capability downgrade. |
| `getJobStatus(id)` | Return queued/running/succeeded/failed/cancelled plus actual cost when known; retain structured error retryability. |
| `retrieveAsset(id)` | Return only a successful job's asset, provenance and dimensions. Store source masters immutably outside the adapter. |
| `validateAsset(asset)` | Report exactly which metadata/bytes were checked. Separate visual quality and continuity review. |
| `cancelJob(id)` | Execute only if advertised. Do not assume cancellation is free or instantaneous. |

The mock supports aspect ratio, resolution constraints, duration constraints, reference image, start/end frame and seed when advertised. `cameraControl` can be advertised explicitly for contract tests; it remains arbitrary mock metadata, with no production camera behavior. `plans` inject successful/failed completion and actual/cancellation charges. `submitErrors` inject structured rate limits or failures. Polls advance queued to running to a terminal state; this deterministic progression is a fixture, not a production polling policy. Idempotency keys deduplicate equivalent requests and reject changed payloads. Real adapters must verify provider-side idempotency and ambiguous submission outcomes before retrying.

```js
import { MockMediaProvider, BudgetLedger } from './runtime/media-provider.mjs';
const provider = new MockMediaProvider();
const budget = new BudgetLedger({ approved: 25, scope: 'offline pilot fixture', unit: 'mock-credits' });
const request = { prompt: 'Synthetic geometric test', durationSeconds: 4 };
const quote = provider.estimateCost({ ...request, kind: 'video' });
budget.reserve('pilot-1', quote.maximumUnits);
const job = provider.generateVideo(request, { idempotencyKey: 'pilot-1' });
provider.getJobStatus(job.id); // running
const completed = provider.getJobStatus(job.id); // succeeded
budget.settle('pilot-1', completed.actualUnits);
const asset = provider.retrieveAsset(job.id); // metadata fixture only
```

The ledger uses nonnegative integer billing units and keeps approved, committed, actual gross charges, confirmed refunds and remaining allowance separate. `reserve(id, maximum)` consumes available allowance; each retry needs its own reservation unless a confirmed idempotent replay reuses the accepted job. `settle(id, actual)` records the real cost even when unexpectedly above the reservation or total allowance. Snapshot `reservationOverruns` retains each original bound, actual gross cost, confirmed refunds and remaining exposure. Any unresolved reservation overrun blocks new reservations even when the overall allowance still has room; reconcile the provider's charge before continuing. Negative remaining allowance also blocks reservations. `release(id)` is for a confirmed unbilled reservation, not an assumption after cancellation or a network timeout. `refund(id, amount)` records a confirmed refund without rewriting gross spend; an exposure resolved by a real refund no longer blocks reservations. A revised approved spending plan requires a separately reconciled ledger; there is no method that treats a supplied approval string as authority to erase an overrun.

This in-memory ledger is not user authorization, durable accounting, billing integration or a provider-side hard spending cap. For a live adapter, persist operation IDs and state atomically, reconcile ambiguous outcomes, and obtain the user's actual approved scope/allowance before submission. Never purchase a subscription. Do not pass secrets in prompts, asset metadata or logs.

## Input bounds and failed construction

The mock accepts plain JSON request objects with finite numbers; camera metadata cannot contain cycles, undefined values, accessors, non-JSON objects or named array properties. Returned dimensions must be positive safe integers no larger than the advertised 16384-pixel mock bound. These are offline fixture constraints, not claims about a live model's supported resolutions. Idempotency cannot hide changed metadata through nonfinite-to-null serialization.

Timeline interpolation avoids overflow in finite extreme channels/time spans. The video controller validates callbacks, schedulers and a static fallback before mutating media. If setup throws, it removes already owned listeners/callbacks and restores media visibility. Host callbacks should still handle their own application errors; this controller does not supervise the rest of a framework application.

## Verification and limits

Run the offline suite from the skill directory with Node.js 20+:

```sh
node --test tests/runtime/*.test.mjs
```

The suite uses fake platform/video callbacks to verify scheduling, delayed-frame behavior, reverse/jump seeking, asset invalidation, reduced motion, failure fallback, resize/orientation, disposal, timeline determinism, mock capabilities, idempotency and budget accounting. These tests do not measure hardware decode latency, Safari/iOS restrictions, GPU performance, real provider costs, live cancellation or temporal visual quality. Real sites additionally need browser interaction and recorded temporal evidence with their actual media at the intended device/network tiers.

`examples/runtime-demo/index.html` and its original synthetic `probe.mp4` exercise the runtime with real browser decode. Optional `node tests/runtime/browser-smoke.mjs` requires an independently installed `playwright` package and Chromium. `PLAYWRIGHT_MODULE` may name an absolute module directory, `BROWSER_EXECUTABLE` may name an installed browser, and `RUNTIME_EVIDENCE_DIR` enables six screenshots, recorded WebM session and a JSON report with presented-frame samples. The test serves only the local skill directory on `127.0.0.1` and closes its server/browser. It performs keyboard end/home seeks, rapid/reverse seeking, six responsive widths, reduced motion, intentional missing media, restoration and disposal. Missing-media 404 is an expected injected failure. This smoke test is separate from the offline unit glob.

API references inspected 2026-10-25: [video frame callback specification](https://wicg.github.io/video-rvfc/), [HTML media seeking](https://html.spec.whatwg.org/multipage/media.html#seeking), [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion). No upstream skill implementation is bundled in these original modules.
