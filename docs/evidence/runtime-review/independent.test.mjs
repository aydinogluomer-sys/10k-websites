import test from 'node:test';
import assert from 'node:assert/strict';
import { MockMediaProvider, BudgetLedger } from '../../outputs/10k-websites/assets/runtime/media-provider.mjs';
import { createTimeline, createScrollVideo } from '../../outputs/10k-websites/assets/runtime/scroll-video.mjs';

test('independent: invalid dimensions are rejected before accepting a mock job', () => {
  const p = new MockMediaProvider();
  for (const aspectRatio of [`${'9'.repeat(400)}:1`, '1:1000000', '1:0.00000001']) {
    assert.throws(() => p.generateImage({ prompt: 'fixture', aspectRatio }, { idempotencyKey: 'same' }));
  }
  assert.equal(p.generateImage({ prompt: 'fixture', aspectRatio: '1:1' }, { idempotencyKey: 'same' }).id, 'mock-1');
  for (const width of [Infinity, NaN, 0, -1, '720', 0.5, 16385]) {
    assert.equal(p.validateAsset({ synthetic: true, provider: 'offline-mock', width, height: 720 }).valid, false);
  }
});

test('independent: invalid camera metadata cannot collide with valid null or mutate IDs', () => {
  const p = new MockMediaProvider({ features: ['cameraControl'] });
  for (const x of [Infinity, NaN, undefined, new Date()]) {
    assert.throws(() => p.generateVideo({ prompt: 'fixture', cameraControl: { x } }, { idempotencyKey: 'same' }));
  }
  const job = p.generateVideo({ prompt: 'fixture', cameraControl: { x: null } }, { idempotencyKey: 'same' });
  assert.equal(job.id, 'mock-1');
  assert.throws(() => p.generateVideo({ prompt: 'fixture', cameraControl: { x: 1 } }, { idempotencyKey: 'same' }), e => e.code === 'IDEMPOTENCY_CONFLICT');
});

test('independent: JSON request shape rejects decorated arrays at root and in camera metadata', () => {
  const p = new MockMediaProvider({ features: ['cameraControl'] });
  assert.throws(() => p.submit(Object.assign([], { kind: 'image', prompt: 'first' }), { idempotencyKey: 'shape' }));
  const decorated = Object.assign([1, 2], { ignored: 'different data' });
  assert.throws(() => p.generateVideo({ prompt: 'fixture', cameraControl: { path: decorated } }, { idempotencyKey: 'shape' }));
  assert.equal(p.generateVideo({ prompt: 'fixture', cameraControl: { path: [1, 2] } }, { idempotencyKey: 'shape' }).id, 'mock-1');
});

test('independent: finite timeline extremes have exact sensible midpoint/endpoints', () => {
  const sample = createTimeline([{ time: 0, x: -1e308 }, { time: 1, x: 1e308 }]);
  assert.equal(sample(0).x, -1e308); assert.equal(sample(.5).x, 0); assert.equal(sample(1).x, 1e308);
  const time = createTimeline([{ time: -1e308, x: 0 }, { time: 1e308, x: 100 }]);
  assert.equal(time(0).x, 50);
  for (const t of [-Number.MAX_VALUE, -.9e308, 0, .9e308, Number.MAX_VALUE]) assert(Number.isFinite(time(t).x));
});

test('independent: accounting failures are atomic and real overrun evidence persists', () => {
  const ledger = new BudgetLedger({ approved: 100, scope: 'offline independent fixture' });
  ledger.reserve('a', 20);
  let before = ledger.snapshot();
  assert.throws(() => ledger.settle('a', NaN)); assert.deepEqual(ledger.snapshot(), before);
  ledger.settle('a', 25);
  before = ledger.snapshot(); assert.throws(() => ledger.reserve('b', 1)); assert.deepEqual(ledger.snapshot(), before);
  assert.equal(before.actual, 25); assert.equal(before.reservationOverruns[0].exposure, 5);
  assert.throws(() => ledger.refund('a', 26)); assert.deepEqual(ledger.snapshot(), before);
  ledger.refund('a', 5); assert.equal(ledger.snapshot().actual, 25); assert.equal(ledger.snapshot().refunded, 5);
  ledger.reserve('b', 1); assert.equal(ledger.snapshot().committed, 1);
});

class Video extends EventTarget {
  duration = 10; readyState = 2; seeking = false; hidden = false; currentTime = 0;
  owned = new Set(); frames = new Map(); next = 1;
  addEventListener(type, listener, options) { super.addEventListener(type, listener, options); this.owned.add(type); }
  removeEventListener(type, listener, options) { super.removeEventListener(type, listener, options); this.owned.delete(type); }
  pause() {}
  requestVideoFrameCallback(fn) { const id = this.next++; this.frames.set(id, fn); return id; }
  cancelVideoFrameCallback(id) { this.frames.delete(id); }
}

test('independent: failed construction restores owned resources and original visibility', () => {
  for (const options of [{ onState: null }, { onState: () => { throw new Error('consumer'); } }, { requestFrame: () => { throw new Error('scheduler'); } }]) {
    const video = new Video(), fallback = { hidden: true };
    assert.throws(() => createScrollVideo({ video, fallback, motionQuery: null, eventTarget: null,
      requestFrame: () => 1, cancelFrame: () => {}, ...options }));
    assert.equal(video.owned.size, 0); assert.equal(video.frames.size, 0);
    assert.equal(video.hidden, false); assert.equal(fallback.hidden, true);
  }
});

test('independent: stale compositor callback cannot mutate after disposal', () => {
  const video = new Video(), fallback = { hidden: true }, observed = [];
  const controller = createScrollVideo({ video, fallback, motionQuery: null, eventTarget: null,
    requestFrame: () => 1, cancelFrame: () => {}, onFrame: frame => observed.push(frame) });
  const callback = [...video.frames.values()][0];
  controller.dispose(); controller.dispose(); callback(1, { mediaTime: 4 });
  assert.equal(observed.length, 0); assert.equal(video.frames.size, 0); assert.equal(video.owned.size, 0);
  assert.equal(video.hidden, false); assert.equal(fallback.hidden, true);
});

test('independent: mock results are expressly metadata fixtures with no quality/billing verification claim', () => {
  const p = new MockMediaProvider();
  assert.equal(p.discoverCapabilities().live, false);
  const job = p.generateImage({ prompt: 'fixture' }, { idempotencyKey: 'honesty' });
  p.getJobStatus(job.id); p.getJobStatus(job.id);
  const asset = p.retrieveAsset(job.id), validation = p.validateAsset(asset);
  assert(asset.uri.startsWith('mock://')); assert.equal(asset.provenance.generatedMedia, false);
  assert.equal(validation.visualQualityVerified, false); assert.equal(validation.continuityVerified, false);
});
