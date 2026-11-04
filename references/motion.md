# Motion and cinematic implementation

Use the least costly mechanism that delivers the chosen experience: CSS → Web Animations API → project-native animation library → canvas/video → WebGL where justified. No minimum effect count. No smooth-scroll requirement.

## Motion contract

Specify purpose, trigger/input, start/middle/end states, readable holds, interpolation/easing, duration or scroll range, typography anchors, focus behavior, interruption/reversal, resize/orientation behavior, static equivalent and cleanup. Record the accepted transform/time samples with tolerances rather than comparing uncontrolled animation screenshots.

One scroll authority and one owner for each animation loop. With GSAP/ScrollTrigger use current documented context/revert or kill lifecycle in the host component; with optional Lenis use the existing application's loop rather than creating a second one. Do not nest scroll locks or pin essential navigation. Keyboard, touch and browser history retain expected behavior.

## Frame-linked text

Scroll chooses a desired media time. It does not prove that frame has decoded/presented. Use `requestVideoFrameCallback` metadata `mediaTime` to compute text state when supported; distinguish compositor presentation from exact photon/display timing. `currentTime`/`seeked` fallback is lower-confidence and may lag. Use one outstanding seek, latest-wins pending target and bounded work. Never create unbounded seek/RAF queues.

The original optional runtime is documented in [runtime-api.md](runtime-api.md). It is a reusable primitive, not a universal cinematic engine. Integrate with framework lifecycle and the host's measurements. It does not create media, solve arbitrary camera projection or certify cross-device frame accuracy.

Test normal/rapid/reverse scrolling, arbitrary jumps, repeated seeks, decoder delay, media replacement, resize/orientation, reduced-motion changes, missing/failed media and route teardown. Capture temporal logs and actual playback, not only still images. Report declared tolerance, source of presented time and browser/device.

## Images, video and GPU

Choose responsive sources before loading and preserve equivalent timelines when switching variants. Map typography to each variant's actual media timeline and dimensions; do not reuse a desktop FPS assumption on a phone variant. Limit image sequence buffers and texture sizes by measured device behavior. Defer noncritical video and WebGL; reserve layout dimensions and keep poster/content useful before load.

For Three.js/R3F dispose geometries, materials, textures, controls, render targets, event listeners and observers at the owning lifecycle. Handle context lost/restored with a usable static composition; recreate only the affected resources. Test actual context-loss recovery when this path exists. The bundled fixture simulates media failure; it does not prove Three.js/WebGL recovery.

Prefer device capability and observed performance to user-agent-only tiers. Respect reduced motion and save-data where available, avoid autoplay audio, preserve pause/stop controls when required. Reduced-motion content should not inherit long cinematic blank scroll distances.
