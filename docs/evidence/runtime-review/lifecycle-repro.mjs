import { createScrollVideo } from '../../outputs/10k-websites/assets/runtime/scroll-video.mjs';

class TrackedVideo extends EventTarget {
  duration = 10; readyState = 2; seeking = false; hidden = false; currentTime = 0; listeners = new Set();
  addEventListener(type, listener, options) { super.addEventListener(type, listener, options); this.listeners.add(type); }
  removeEventListener(type, listener, options) { super.removeEventListener(type, listener, options); this.listeners.delete(type); }
  pause() {}
}
const observations = [];
for (const [name, onState] of [['invalid-callback', null], ['throwing-callback', () => { throw new Error('consumer callback failed'); }]]) {
  const video = new TrackedVideo(), fallback = { hidden: true };
  let error;
  try {
    createScrollVideo({ video, fallback, onState, motionQuery: null, eventTarget: null,
      requestFrame: () => 1, cancelFrame: () => {} });
  } catch (caught) { error = caught.message; }
  observations.push({ name, error, listenersAfterFailedFactory: [...video.listeners], videoHidden: video.hidden, fallbackHidden: fallback.hidden });
}
console.log(JSON.stringify(observations, null, 2));
