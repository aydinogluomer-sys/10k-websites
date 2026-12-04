import test from 'node:test';
import assert from 'node:assert/strict';
import { createScrollVideo, createTimeline } from '../../assets/runtime/scroll-video.mjs';

class FakeVideo extends EventTarget {
  duration = 10; readyState = 2; seeking = false; hidden = true; pauses = 0;
  _time = 0; seeks = []; callbacks = new Map(); next = 1;
  get currentTime() { return this._time; }
  set currentTime(time) { this._time = time; this.seeking = true; this.seeks.push(time); }
  pause() { this.pauses += 1; }
  requestVideoFrameCallback(fn) { const id = this.next++; this.callbacks.set(id, fn); return id; }
  cancelVideoFrameCallback(id) { this.callbacks.delete(id); }
  finishSeek() { this.seeking = false; this.dispatchEvent(new Event('seeked')); }
  present(mediaTime) {
    const [id, fn] = this.callbacks.entries().next().value ?? [];
    if (fn) { this.callbacks.delete(id); fn(1, { mediaTime, presentedFrames: id, expectedDisplayTime: 2 }); }
  }
}

function fixture(options = {}) {
  const video = new FakeVideo(), fallback = { hidden: false }, events = new EventTarget(), motion = new EventTarget();
  motion.matches = false;
  const frames = [], states = [], rafs = new Map(), timers = new Map();
  let next = 1;
  const controller = createScrollVideo({ video, fallback, eventTarget: events, motionQuery: motion,
    onFrame: frame => frames.push(frame), onState: state => states.push(state),
    requestFrame: fn => { const id = next++; rafs.set(id, fn); return id; }, cancelFrame: id => rafs.delete(id),
    setTimer: fn => { const id = next++; timers.set(id, fn); return id; }, clearTimer: id => timers.delete(id), ...options });
  return { video, fallback, events, motion, frames, states, rafs, timers, controller,
    tick() { const queue = [...rafs.values()]; rafs.clear(); queue.forEach(fn => fn()); },
    timeout() { const queue = [...timers.values()]; timers.clear(); queue.forEach(fn => fn()); },
  };
}

test('rapid and reverse progress coalesce; only one seek remains in flight', () => {
  const f = fixture();
  f.controller.setProgress(.3); f.controller.setProgress(.8); f.controller.setProgress(.6);
  assert.equal(f.rafs.size, 1);
  f.tick(); assert.deepEqual(f.video.seeks, [9.999 * .6]);
  f.controller.setProgress(.9); f.controller.setProgress(.1); f.tick();
  assert.equal(f.video.seeks.length, 1);
  f.video.finishSeek(); f.tick();
  assert.deepEqual(f.video.seeks, [9.999 * .6, 9.999 * .1]);
  f.video.finishSeek(); f.tick();
  assert.equal(f.timers.size, 0); assert.equal(f.rafs.size, 0);
  f.controller.dispose();
});

test('typography follows presented mediaTime, never pending scroll or seeked time', () => {
  const f = fixture();
  f.controller.setProgress(.8); f.tick(); f.video.finishSeek();
  assert.equal(f.frames.length, 0);
  f.video.present(2.5);
  assert.equal(f.frames[0].mediaTime, 2.5);
  assert.equal(f.frames[0].source, 'presented-frame');
  assert.ok(f.frames[0].progress < .3);
  assert.equal(f.video.callbacks.size, 1);
  f.controller.dispose();
});

test('requestVideoFrameCallback fallback labels its weaker media-time evidence', () => {
  const video = new FakeVideo(); video.requestVideoFrameCallback = undefined; video.cancelVideoFrameCallback = undefined;
  const f = fixture({ video });
  f.controller.setProgress(.5); f.tick();
  video.dispatchEvent(new Event('timeupdate')); assert.equal(f.frames.length, 0);
  video.finishSeek();
  assert.equal(f.frames.length, 1); assert.equal(f.frames[0].source, 'media-time-fallback');
  f.controller.dispose();
});

test('reduced motion presents static fallback; changing preference restores latest target', () => {
  const f = fixture(); f.controller.setProgress(.4); f.tick(); f.video.finishSeek(); f.tick();
  f.motion.matches = true; f.motion.dispatchEvent(new Event('change'));
  assert.equal(f.controller.snapshot().mode, 'fallback'); assert.equal(f.fallback.hidden, false);
  assert.equal(f.video.hidden, true); assert.equal(f.video.callbacks.size, 0);
  f.controller.setProgress(.7); f.tick(); assert.equal(f.video.seeks.length, 1);
  f.motion.matches = false; f.motion.dispatchEvent(new Event('change')); f.tick();
  assert.equal(f.video.seeks.length, 2); assert.equal(f.video.seeks[1], 9.999 * .7);
  f.controller.dispose();
});

test('timeout and media errors retain accessible static alternative and stop work', () => {
  const f = fixture(); f.controller.setProgress(.4); f.tick(); f.timeout();
  assert.equal(f.states.at(-1).reason, 'seek-timeout'); assert.equal(f.fallback.hidden, false);
  assert.equal(f.video.callbacks.size, 0);
  f.controller.setProgress(.9); f.tick(); assert.equal(f.video.seeks.length, 1);
  f.controller.dispose();
  const g = fixture(); g.video.dispatchEvent(new Event('error'));
  assert.equal(g.states.at(-1).reason, 'media-error'); assert.equal(g.video.callbacks.size, 0);
  g.controller.dispose();
});

test('asset replacement invalidates obsolete callbacks; new metadata can restart', () => {
  const f = fixture(); const stale = [...f.video.callbacks.values()][0];
  f.video.duration = NaN; f.video.readyState = 0; f.video.dispatchEvent(new Event('emptied'));
  stale(1, { mediaTime: 7 }); assert.equal(f.frames.length, 0);
  assert.equal(f.fallback.hidden, false);
  f.video.duration = 4; f.video.readyState = 2; f.video.dispatchEvent(new Event('loadedmetadata'));
  f.controller.setProgress(1); f.tick(); assert.equal(f.video.seeks.at(-1), 3.999);
  f.video.present(3.9); assert.equal(f.frames.at(-1).mediaTime, 3.9);
  f.controller.dispose();
});

test('scroll, resize and orientation events recalculate progress without changing typography early', () => {
  let progress = .2; const f = fixture({ getProgress: () => progress }); f.tick();
  assert.equal(f.video.seeks[0], 9.999 * .2); f.video.finishSeek(); f.tick();
  progress = .6; f.events.dispatchEvent(new Event('resize')); f.events.dispatchEvent(new Event('orientationchange'));
  assert.equal(f.rafs.size, 1); f.tick(); assert.equal(f.video.seeks.at(-1), 9.999 * .6);
  assert.equal(f.frames.length, 0); f.controller.dispose();
});

test('dispose is idempotent, cancels callbacks/timers and removes event listeners', () => {
  const f = fixture({ getProgress: () => .6 }); f.tick(); const stale = [...f.video.callbacks.values()][0];
  f.controller.dispose(); f.controller.dispose();
  assert.equal(f.video.callbacks.size, 0); assert.equal(f.rafs.size, 0); assert.equal(f.timers.size, 0);
  f.events.dispatchEvent(new Event('scroll')); f.video.finishSeek(); stale(1, { mediaTime: 2 });
  assert.equal(f.rafs.size, 0); assert.equal(f.frames.length, 0);
  assert.equal(f.video.hidden, true); assert.equal(f.fallback.hidden, false);
});

test('progress is clamped and invalid input rejected', () => {
  const f = fixture(); assert.throws(() => f.controller.setProgress(NaN));
  f.controller.setProgress(4); f.tick(); assert.equal(f.video.seeks[0], 9.999);
  f.video.finishSeek(); f.controller.setProgress(-1); f.tick(); assert.equal(f.video.seeks[1], 0);
  f.controller.dispose();
});

test('numeric timeline is deterministic under reverse and arbitrary time jumps', () => {
  const frames = [{ time: 0, x: 0, opacity: 1 }, { time: 2, x: 100, opacity: .5 }, { time: 4, x: -20, opacity: 0 }];
  const sample = createTimeline(frames); frames[0].x = 999;
  assert.deepEqual(sample(1), { x: 50, opacity: .75 });
  assert.deepEqual(sample(3), { x: 40, opacity: .25 });
  assert.deepEqual(sample(1), { x: 50, opacity: .75 });
  assert.deepEqual(sample(-1), { x: 0, opacity: 1 });
  assert.deepEqual(sample(100), { x: -20, opacity: 0 });
  assert.throws(() => createTimeline([{ time: 1, x: 1 }, { time: 1, x: 2 }]));
  assert.throws(() => createTimeline([{ time: 0, x: 1 }, { time: 1, y: 2 }]));
});

test('extreme finite channels and time spans remain finite and interpolate correctly', () => {
  const sample = createTimeline([{ time: -1e308, x: 1e308 }, { time: 1e308, x: -1e308 }]);
  assert.equal(sample(0).x, 0);
  assert.equal(sample(-1e308).x, 1e308);
  assert.equal(sample(1e308).x, -1e308);
  assert.ok(Number.isFinite(sample(5e307).x));
  const same = createTimeline([{ time: 0, x: Number.MAX_VALUE }, { time: 1, x: Number.MAX_VALUE }]);
  assert.equal(same(.5).x, Number.MAX_VALUE);
});

test('failed construction validates callbacks and rolls back owned listeners/visibility', () => {
  for (const failure of ['invalid-callback', 'callback-throws', 'scheduler-throws']) {
    const video = new FakeVideo(), fallback = { hidden: false }, active = new Set();
    const add = video.addEventListener.bind(video), remove = video.removeEventListener.bind(video);
    video.addEventListener = (type, fn, opts) => { active.add(fn); add(type, fn, opts); };
    video.removeEventListener = (type, fn, opts) => { active.delete(fn); remove(type, fn, opts); };
    const options = { video, fallback, eventTarget: null, motionQuery: null,
      requestFrame: () => 1, cancelFrame: () => {},
      onState: failure === 'invalid-callback' ? null : failure === 'callback-throws' ? () => { throw new Error('consumer callback'); } : () => {},
    };
    if (failure === 'scheduler-throws') options.requestFrame = () => { throw new Error('scheduler'); };
    assert.throws(() => createScrollVideo(options));
    assert.equal(active.size, 0, failure);
    assert.equal(video.callbacks.size, 0, failure);
    assert.equal(video.hidden, true, failure);
    assert.equal(fallback.hidden, false, failure);
  }
});
