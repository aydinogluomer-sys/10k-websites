/** Original optional runtime. One controller must exclusively own a video's seeks. */
export function createScrollVideo({
  video, fallback, onFrame = () => {}, onState = () => {}, getProgress,
  eventTarget = globalThis.window, motionQuery = eventTarget?.matchMedia?.('(prefers-reduced-motion: reduce)'),
  requestFrame = eventTarget?.requestAnimationFrame?.bind(eventTarget),
  cancelFrame = eventTarget?.cancelAnimationFrame?.bind(eventTarget),
  setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout,
  seekTimeoutMs = 5000, toleranceSeconds = 0.025, startTime = 0, endTime,
} = {}) {
  if (!video || typeof video.addEventListener !== 'function' || typeof video.removeEventListener !== 'function'
      || typeof video.pause !== 'function' || !fallback || typeof fallback !== 'object') throw new TypeError('Video with lifecycle methods and a static fallback required');
  for (const [key, value] of Object.entries({ onFrame, onState, requestFrame, cancelFrame, setTimer, clearTimer })) {
    if (typeof value !== 'function') throw new TypeError(`${key} must be a function`);
  }
  if (getProgress !== undefined && typeof getProgress !== 'function') throw new TypeError('getProgress must be a function');
  for (const target of [motionQuery, eventTarget]) {
    if (target?.addEventListener !== undefined && (typeof target.addEventListener !== 'function' || typeof target.removeEventListener !== 'function')) throw new TypeError('Event targets need matching add/remove methods');
  }
  for (const [key, value] of Object.entries({ seekTimeoutMs, toleranceSeconds, startTime })) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError(`${key} must be finite and nonnegative`);
  }
  if (endTime !== undefined && (!Number.isFinite(endTime) || endTime <= startTime)) throw new RangeError('endTime must exceed startTime');
  let disposed = false, failed = false, loading = false, reduced = Boolean(motionQuery?.matches);
  let desiredProgress = 0, raf = null, frameCallback = null, seekTimer = null, inFlight = false, epoch = 0;
  let mode = null;
  const listeners = [];
  const initialHidden = { video: video.hidden, fallback: fallback?.hidden };
  const hasFrameCallback = typeof video.requestVideoFrameCallback === 'function' && typeof video.cancelVideoFrameCallback === 'function';
  const listen = (target, type, handler, options) => {
    if (!target?.addEventListener) return;
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler, options));
  };
  const range = () => {
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= startTime) return null;
    const end = Math.min(endTime ?? Math.max(0, duration - 0.001), duration);
    return end > startTime ? { start: startTime, end } : null;
  };
  const setMode = (next, reason) => {
    const changed = mode !== next || next === 'fallback';
    mode = next;
    if (fallback) { video.hidden = next !== 'active'; fallback.hidden = next === 'active'; }
    if (changed) onState({ mode: next, reason });
  };
  const clearSeekTimer = () => { if (seekTimer !== null) clearTimer(seekTimer); seekTimer = null; };
  const cancelPending = () => {
    epoch += 1;
    if (raf !== null) cancelFrame(raf);
    if (frameCallback !== null) video.cancelVideoFrameCallback?.(frameCallback);
    raf = frameCallback = null;
    clearSeekTimer();
    inFlight = false;
  };
  const emitFrame = (mediaTime, source, metadata = {}) => {
    if (disposed || failed || reduced || loading || !Number.isFinite(mediaTime)) return;
    const bounds = range();
    if (!bounds) return;
    onFrame({ mediaTime, progress: clamp((mediaTime - bounds.start) / (bounds.end - bounds.start)), source,
      presentedFrames: metadata.presentedFrames, expectedDisplayTime: metadata.expectedDisplayTime });
  };
  const observeFrame = () => {
    if (!hasFrameCallback || frameCallback !== null || disposed || reduced || failed || loading) return;
    const generation = epoch;
    frameCallback = video.requestVideoFrameCallback((_now, metadata) => {
      if (disposed || generation !== epoch) return;
      frameCallback = null;
      emitFrame(metadata.mediaTime, 'presented-frame', metadata);
      observeFrame();
    });
  };
  const fail = (reason) => {
    if (disposed) return;
    failed = true;
    cancelPending();
    video.pause?.();
    setMode('fallback', reason);
  };
  const schedule = () => {
    if (disposed || failed || reduced || loading || raf !== null) return;
    raf = requestFrame(pump);
  };
  function pump() {
    raf = null;
    if (disposed || failed || reduced || loading) return;
    const bounds = range();
    if (!bounds) { setMode('fallback', 'metadata-unavailable'); return; }
    if (getProgress) {
      const next = getProgress();
      if (Number.isFinite(next)) desiredProgress = clamp(next);
    }
    // Never enqueue one seek per scroll event. Retain only the latest requested progress.
    if (inFlight || video.seeking) return;
    const target = bounds.start + desiredProgress * (bounds.end - bounds.start);
    observeFrame();
    if (Math.abs(video.currentTime - target) <= toleranceSeconds) {
      if (video.readyState >= 2) setMode('active', hasFrameCallback ? 'frame-callback' : 'time-fallback');
      return;
    }
    inFlight = true;
    seekTimer = setTimer(() => fail('seek-timeout'), seekTimeoutMs);
    try { video.currentTime = target; }
    catch { fail('seek-rejected'); }
  }
  const mediaReady = () => {
    if (disposed || failed || reduced) return;
    loading = false;
    if (video.readyState >= 2 && range()) setMode('active', hasFrameCallback ? 'frame-callback' : 'time-fallback');
    observeFrame();
    schedule();
  };
  const seeked = () => {
    if (disposed) return;
    inFlight = false;
    clearSeekTimer();
    if (!hasFrameCallback && !video.seeking && video.readyState >= 2) emitFrame(video.currentTime, 'media-time-fallback');
    mediaReady();
  };
  const fallbackTime = () => {
    if (!hasFrameCallback && !video.seeking && video.readyState >= 2) emitFrame(video.currentTime, 'media-time-fallback');
  };
  const replaceMedia = () => {
    if (disposed) return;
    cancelPending();
    failed = false;
    loading = true;
    video.pause?.();
    setMode('fallback', reduced ? 'reduced-motion' : 'media-loading');
  };
  const motionChanged = () => {
    if (disposed) return;
    reduced = Boolean(motionQuery.matches);
    cancelPending();
    video.pause?.();
    if (reduced) setMode('fallback', 'reduced-motion');
    else if (failed) setMode('fallback', 'media-error');
    else { mediaReady(); }
  };
  const dispose = (suppressErrors = false) => {
    if (disposed) return;
    disposed = true;
    epoch += 1;
    const pendingRaf = raf, pendingVideo = frameCallback, pendingTimer = seekTimer;
    raf = frameCallback = seekTimer = null;
    inFlight = false;
    const cleanup = [
      () => { if (pendingRaf !== null) cancelFrame(pendingRaf); },
      () => { if (pendingVideo !== null) video.cancelVideoFrameCallback(pendingVideo); },
      () => { if (pendingTimer !== null) clearTimer(pendingTimer); },
      ...listeners, () => video.pause(),
      () => { video.hidden = initialHidden.video; },
      () => { fallback.hidden = initialHidden.fallback; },
    ];
    let firstError;
    for (const action of cleanup) { try { action(); } catch (error) { firstError ??= error; } }
    if (firstError && !suppressErrors) throw firstError;
  };
  try {
    listen(video, 'loadedmetadata', mediaReady);
    listen(video, 'durationchange', mediaReady);
    listen(video, 'loadeddata', mediaReady);
    listen(video, 'seeked', seeked);
    listen(video, 'timeupdate', fallbackTime);
    listen(video, 'error', () => fail('media-error'));
    listen(video, 'emptied', replaceMedia);
    listen(motionQuery, 'change', motionChanged);
    if (getProgress) for (const type of ['scroll', 'resize', 'orientationchange']) listen(eventTarget, type, schedule, { passive: true });
    video.pause();
    setMode('fallback', reduced ? 'reduced-motion' : 'media-loading');
    if (video.error) fail('media-error');
    else if (!reduced) mediaReady();
  } catch (error) {
    dispose(true);
    throw error;
  }
  return Object.freeze({
    setProgress(value) {
      if (!Number.isFinite(value)) throw new TypeError('Progress must be finite');
      if (disposed) return;
      desiredProgress = clamp(value);
      schedule();
    },
    refresh() { schedule(); },
    refreshMedia() { replaceMedia(); mediaReady(); },
    snapshot() { return Object.freeze({ mode, disposed, desiredProgress, inFlight, reduced, failed, pendingFrame: frameCallback !== null }); },
    dispose() { dispose(); },
  });
}

const clamp = value => Math.min(1, Math.max(0, value));

/** Piecewise-linear numeric channels sampled from actual presented media time. */
export function createTimeline(keyframes) {
  if (!Array.isArray(keyframes) || !keyframes.length) throw new TypeError('Nonempty keyframes required');
  const channels = Object.keys(keyframes[0]).filter(key => key !== 'time');
  if (!channels.length) throw new TypeError('At least one numeric channel required');
  const frames = keyframes.map((frame, index) => {
    if (!Number.isFinite(frame.time) || (index && frame.time <= keyframes[index - 1].time)) throw new RangeError('Times must strictly increase');
    if (Object.keys(frame).length !== channels.length + 1 || channels.some(key => !Number.isFinite(frame[key]))) throw new TypeError('Every frame must contain the same finite numeric channels');
    return { ...frame };
  });
  return time => {
    if (!Number.isFinite(time)) throw new TypeError('Time must be finite');
    let left = frames[0], right = left;
    for (const frame of frames) {
      right = frame;
      if (time <= frame.time) break;
      left = frame;
    }
    const span = right.time - left.time;
    const t = right.time === left.time ? 0 : clamp(Number.isFinite(span)
      ? (time - left.time) / span
      : (time / 2 - left.time / 2) / (right.time / 2 - left.time / 2));
    // A convex combination avoids overflowing (right-left) for finite channels
    // on opposite ends of the numeric range.
    return Object.fromEntries(channels.map(key => [key, (1 - t) * left[key] + t * right[key]]));
  };
}
