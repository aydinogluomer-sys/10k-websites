import test from 'node:test';
import assert from 'node:assert/strict';
import { BudgetLedger, MockMediaProvider, ProviderError } from '../../assets/runtime/media-provider.mjs';

test('ledger separates approval, reservations, real charge and confirmed refund', () => {
  const budget = new BudgetLedger({ approved: 100, scope: 'approved campaign images', unit: 'credits' });
  budget.reserve('first', 30); budget.reserve('second', 20);
  assert.deepEqual(budget.snapshot(), { approved: 100, committed: 50, actual: 0, refunded: 0, remaining: 50, overBudget: false, reservationOverruns: [], scope: 'approved campaign images', unit: 'credits' });
  budget.settle('first', 25); budget.release('second'); budget.refund('first', 5);
  assert.equal(budget.snapshot().actual, 25); assert.equal(budget.snapshot().refunded, 5);
  assert.equal(budget.snapshot().committed, 0); assert.equal(budget.snapshot().remaining, 80);
  assert.throws(() => budget.settle('first', 25)); assert.throws(() => budget.release('second'));
  assert.throws(() => budget.refund('first', 21));
});

test('retries consume separate allowance; unexpected costs remain visible and block further reservations', () => {
  const budget = new BudgetLedger({ approved: 30, scope: 'one pilot and permitted retry' });
  budget.reserve('pilot', 20); budget.settle('pilot', 20);
  assert.throws(() => budget.reserve('retry', 20), /allowance/);
  budget.reserve('retry', 10); budget.settle('retry', 15);
  assert.equal(budget.snapshot().actual, 35); assert.equal(budget.snapshot().remaining, -5);
  assert.equal(budget.snapshot().overBudget, true); assert.throws(() => budget.reserve('more', 0));
});

test('ledger rejects fractional/negative units, duplicate references and releases after settlement', () => {
  assert.throws(() => new BudgetLedger({ approved: -1, scope: 'test' }));
  assert.throws(() => new BudgetLedger({ approved: 1, scope: '' }));
  const ledger = new BudgetLedger({ approved: 2, scope: 'test' });
  assert.throws(() => ledger.reserve('a', .5)); ledger.reserve('a', 1);
  assert.throws(() => ledger.reserve('a', 1)); assert.throws(() => ledger.settle('a', NaN));
  ledger.settle('a', 1); assert.throws(() => ledger.release('a'));
});

test('quote overruns are exposed and stop submissions even inside the total allowance', () => {
  const ledger = new BudgetLedger({ approved: 100, scope: 'test' });
  ledger.reserve('surprise', 20); ledger.settle('surprise', 25);
  assert.equal(ledger.snapshot().remaining, 75);
  assert.deepEqual(ledger.snapshot().reservationOverruns, [{ id: 'surprise', maximum: 20, actual: 25, refunded: 0, exposure: 5 }]);
  assert.throws(() => ledger.reserve('next', 1), /overrun/);
  ledger.refund('surprise', 5); assert.deepEqual(ledger.snapshot().reservationOverruns, []);
  ledger.reserve('next', 1); assert.equal(ledger.snapshot().committed, 1);
});

test('mock capabilities are copied; unsupported operations never silently downgrade', () => {
  const provider = new MockMediaProvider({ kinds: ['image'], features: [], cancellation: false });
  const caps = provider.discoverCapabilities(); caps.kinds.push('video');
  assert.deepEqual(provider.discoverCapabilities().kinds, ['image']);
  assert.throws(() => provider.generateVideo({ prompt: 'scene' }, { idempotencyKey: 'a' }), error => error.code === 'UNSUPPORTED_KIND');
  assert.throws(() => provider.generateImage({ prompt: 'product', seed: 4 }, { idempotencyKey: 'b' }), error => error.code === 'UNSUPPORTED_CAPABILITY');
  assert.throws(() => provider.cancelJob('anything'), error => error.code === 'UNSUPPORTED_CAPABILITY');
});

test('mock jobs progress queued/running/succeeded and return honest metadata-only fixtures', () => {
  const provider = new MockMediaProvider(); const request = { prompt: 'product turn', durationSeconds: 6, aspectRatio: '1:1', resolution: '1080p' };
  const job = provider.generateVideo(request, { idempotencyKey: 'job-a' }); assert.equal(job.state, 'queued');
  assert.throws(() => provider.retrieveAsset(job.id), error => error.code === 'ASSET_NOT_READY');
  assert.equal(provider.getJobStatus(job.id).state, 'running');
  assert.equal(provider.getJobStatus(job.id).state, 'succeeded');
  const asset = provider.retrieveAsset(job.id); assert.equal(asset.provenance.generatedMedia, false);
  assert.equal(asset.width, 1080); assert.equal(asset.height, 1080); assert.equal(asset.durationSeconds, 6);
  assert.equal(provider.validateAsset(asset).visualQualityVerified, false);
  assert.equal(provider.validateAsset({ ...asset, width: 0 }).valid, false);
});

test('idempotency deduplicates reordered equivalent requests and rejects conflicting retries', () => {
  const provider = new MockMediaProvider();
  const first = provider.generateImage({ prompt: 'a', aspectRatio: '4:3' }, { idempotencyKey: 'same' });
  const again = provider.submit({ aspectRatio: '4:3', kind: 'image', prompt: 'a' }, { idempotencyKey: 'same' });
  assert.equal(first.id, again.id);
  assert.throws(() => provider.generateImage({ prompt: 'different' }, { idempotencyKey: 'same' }), error => error.code === 'IDEMPOTENCY_CONFLICT');
  assert.throws(() => provider.generateImage({ prompt: 'a' }), error => error.code === 'IDEMPOTENCY_REQUIRED');
});

test('rate limit requires explicit retry; failed and cancelled jobs preserve actual mock charges', () => {
  const provider = new MockMediaProvider({ submitErrors: [{ code: 'RATE_LIMIT', retryable: true, retryAfterMs: 200 }],
    plans: [{ outcome: 'failed', actualUnits: 3, code: 'INVALID_SOURCE', retryable: false }, { cancelUnits: 2 }] });
  assert.throws(() => provider.generateImage({ prompt: 'a' }, { idempotencyKey: 'a' }), error => error instanceof ProviderError && error.retryable && error.retryAfterMs === 200 && !error.accepted);
  const first = provider.generateImage({ prompt: 'a' }, { idempotencyKey: 'a' });
  provider.getJobStatus(first.id); const failed = provider.getJobStatus(first.id);
  assert.equal(failed.state, 'failed'); assert.equal(failed.actualUnits, 3); assert.equal(failed.error.retryable, false);
  const second = provider.generateImage({ prompt: 'b' }, { idempotencyKey: 'b' });
  const cancelled = provider.cancelJob(second.id); assert.equal(cancelled.state, 'cancelled'); assert.equal(cancelled.actualUnits, 2);
  assert.equal(provider.getJobStatus(second.id).state, 'cancelled');
});

test('asset constraints reject malformed ratios, unadvertised resolution and unsupported duration', () => {
  const provider = new MockMediaProvider();
  for (const request of [{ kind: 'image', prompt: 'x', aspectRatio: '0:3' }, { kind: 'image', prompt: 'x', durationSeconds: 5 },
    { kind: 'video', prompt: 'x', durationSeconds: 100 }, { kind: 'image', prompt: 'x', resolution: '8k' },
    { kind: 'image', prompt: 'x', startFrame: 'asset-1' }]) assert.throws(() => provider.estimateCost(request), ProviderError);
});

test('malformed fixture plans and overflow cannot leave partially mutated state', () => {
  assert.throws(() => new MockMediaProvider({ plans: [{ cancelUnits: -1 }] }));
  assert.throws(() => new MockMediaProvider({ features: ['inventedApi'] }));
  const ledger = new BudgetLedger({ approved: 1, scope: 'edge test' });
  ledger.reserve('a', 0); ledger.settle('a', Number.MAX_SAFE_INTEGER);
  assert.throws(() => ledger.reserve('b', 0));
  assert.equal(ledger.snapshot().actual, Number.MAX_SAFE_INTEGER);
});

test('aspect ratios cannot create zero, infinite or out-of-bound mock dimensions', () => {
  const provider = new MockMediaProvider();
  for (const ratio of ['1:0.' + '0'.repeat(300) + '1', '1' + '0'.repeat(310) + ':1', '1:1000000', '1000000:1']) {
    assert.throws(() => provider.generateImage({ prompt: 'bounds', aspectRatio: ratio }, { idempotencyKey: 'bounded' }), error => error.code === 'INVALID_REQUEST');
  }
  const job = provider.generateImage({ prompt: 'bounds', aspectRatio: '4:3' }, { idempotencyKey: 'bounded' });
  assert.equal(job.id, 'mock-1'); // Invalid requests never commit jobs/idempotency keys.
  provider.getJobStatus(job.id); provider.getJobStatus(job.id);
  assert.equal(provider.retrieveAsset(job.id).width, 960);
  const valid = provider.retrieveAsset(job.id);
  for (const width of [Infinity, NaN, '720', .5, 0, 16385]) assert.equal(provider.validateAsset({ ...valid, width }).valid, false);
  assert.equal(provider.validateAsset(valid).valid, true);
});

test('camera metadata must be finite JSON and cannot collide with null idempotency', () => {
  const provider = new MockMediaProvider({ features: ['cameraControl'] });
  const cyclic = {}; cyclic.self = cyclic;
  for (const cameraControl of [{ x: Infinity }, { x: NaN }, { x: undefined }, { x: 1n }, { x: new Date() }, cyclic]) {
    assert.throws(() => provider.generateVideo({ prompt: 'camera', cameraControl }, { idempotencyKey: 'camera' }), error => error.code === 'INVALID_REQUEST');
  }
  const job = provider.generateVideo({ prompt: 'camera', cameraControl: { x: null } }, { idempotencyKey: 'camera' });
  assert.equal(job.id, 'mock-1');
  assert.throws(() => provider.generateVideo({ prompt: 'camera', cameraControl: { x: 0 } }, { idempotencyKey: 'camera' }), error => error.code === 'IDEMPOTENCY_CONFLICT');
});

test('array named properties cannot bypass JSON request idempotency', () => {
  const provider = new MockMediaProvider({ features: ['cameraControl'] });
  const request = Object.assign([], { kind: 'image', prompt: 'first' });
  assert.throws(() => provider.submit(request, { idempotencyKey: 'array' }), error => error.code === 'INVALID_REQUEST');
  const points = Object.assign([1, 2], { direction: 'left' });
  assert.throws(() => provider.generateVideo({ prompt: 'path', cameraControl: { points } }, { idempotencyKey: 'array' }), error => error.code === 'INVALID_REQUEST');
  const job = provider.generateVideo({ prompt: 'path', cameraControl: { points: [1, 2] } }, { idempotencyKey: 'array' });
  assert.equal(job.id, 'mock-1');
  assert.throws(() => provider.generateVideo({ prompt: 'path', cameraControl: { points: [2, 1] } }, { idempotencyKey: 'array' }), error => error.code === 'IDEMPOTENCY_CONFLICT');
});
