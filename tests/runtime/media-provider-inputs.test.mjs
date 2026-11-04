import test from 'node:test';
import assert from 'node:assert/strict';
import { MockMediaProvider } from '../../assets/runtime/media-provider.mjs';

for (const [method, kind] of [['submit', 'image'], ['generateImage', 'image'], ['generateVideo', 'video']]) {
  test(`${method} rejects original non-JSON input before field access or job mutation`, () => {
    const provider = new MockMediaProvider({ plans: [{ actualUnits: 7 }] });
    let getterCalls = 0;
    const promptAccessor = { kind };
    Object.defineProperty(promptAccessor, 'prompt', {
      enumerable: true, get() { getterCalls++; return 'Must not be read'; },
    });
    const kindAccessor = { prompt: 'Must not normalize before validation' };
    Object.defineProperty(kindAccessor, 'kind', {
      enumerable: true, get() { getterCalls++; return kind; },
    });
    const cameraControl = {};
    Object.defineProperty(cameraControl, 'pan', {
      enumerable: true, get() { getterCalls++; return 1; },
    });
    class Request { constructor() { this.kind = kind; this.prompt = 'Non-plain request'; } }
    for (const request of [promptAccessor, kindAccessor,
      { kind, prompt: 'Nested accessor', cameraControl }, new Request()]) {
      assert.throws(() => provider[method](request, { idempotencyKey: 'same-logical-request' }),
        error => error.code === 'INVALID_REQUEST');
      assert.equal(getterCalls, 0, 'rejected input must not execute a getter');
    }
    const valid = { kind, prompt: 'Plain data control' };
    const job = provider[method](valid, { idempotencyKey: 'same-logical-request' });
    assert.equal(job.id, 'mock-1', 'invalid input must not consume a job ID');
    assert.equal(provider[method](valid, { idempotencyKey: 'same-logical-request' }).id, job.id);
    provider.getJobStatus(job.id);
    assert.equal(provider.getJobStatus(job.id).actualUnits, 7, 'invalid input must not consume the first fixture plan');
    assert.equal(provider.retrieveAsset(job.id).mediaType, kind);
  });
}

test('generation wrappers retain their explicit kind and accept null-prototype JSON data', () => {
  for (const [method, kind, suppliedKind] of [['generateImage', 'image', 'video'], ['generateVideo', 'video', 'image']]) {
    const provider = new MockMediaProvider();
    const request = Object.assign(Object.create(null), { kind: suppliedKind, prompt: 'Valid original data' });
    const job = provider[method](request, { idempotencyKey: method });
    provider.getJobStatus(job.id); provider.getJobStatus(job.id);
    assert.equal(provider.retrieveAsset(job.id).mediaType, kind);
    assert.equal(request.kind, suppliedKind, 'normalization must not mutate caller data');
  }
});
