import assert from 'node:assert/strict';
import { MockMediaProvider, BudgetLedger } from '../../outputs/10k-websites/assets/runtime/media-provider.mjs';
import { createTimeline, createScrollVideo } from '../../outputs/10k-websites/assets/runtime/scroll-video.mjs';

const observations = [];

for (const [name, aspectRatio] of [
  ['overflow-ratio', `${'9'.repeat(400)}:1`],
  ['zero-rounded-width', '1:1000000'],
]) {
  const provider = new MockMediaProvider();
  const job = provider.generateImage({ prompt: 'Synthetic fixture', aspectRatio }, { idempotencyKey: name });
  provider.getJobStatus(job.id); provider.getJobStatus(job.id);
  const asset = provider.retrieveAsset(job.id);
  observations.push({ name, width: String(asset.width), height: asset.height,
    validation: provider.validateAsset(asset) });
}

const provider = new MockMediaProvider({ features: ['cameraControl'] });
const first = provider.generateVideo({ prompt: 'Same scene', cameraControl: { x: Infinity } }, { idempotencyKey: 'camera' });
let second;
try {
  second = provider.generateVideo({ prompt: 'Same scene', cameraControl: { x: null } }, { idempotencyKey: 'camera' });
  observations.push({ name: 'idempotency-collision', first: first.id, second: second.id, conflictRejected: false });
} catch (error) { observations.push({ name: 'idempotency-collision', conflictRejected: true, code: error.code }); }

const sample = createTimeline([{ time: 0, x: -1e308 }, { time: 1, x: 1e308 }]);
observations.push({ name: 'finite-channel-overflow', endpoint: String(sample(0).x), midpoint: String(sample(.5).x) });
const extremeTime = createTimeline([{ time: -1e308, x: 0 }, { time: 1e308, x: 100 }]);
observations.push({ name: 'finite-time-overflow', midpoint: String(extremeTime(0).x) });

const valid = provider.validateAsset({ synthetic: true, provider: 'offline-mock', width: Infinity, height: '720' });
observations.push({ name: 'validate-dimensions', validation: valid });

const ledger = new BudgetLedger({ approved: Number.MAX_SAFE_INTEGER, scope: 'independent offline boundary' });
ledger.reserve('a', 0); ledger.settle('a', Number.MAX_SAFE_INTEGER);
const before = ledger.snapshot();
let failed = false;
try { ledger.reserve('b', 1); } catch { failed = true; }
assert(failed);
assert.deepEqual(ledger.snapshot(), before);
observations.push({ name: 'ledger-failed-reserve-atomic', result: 'PASS' });

console.log(JSON.stringify(observations, null, 2));
