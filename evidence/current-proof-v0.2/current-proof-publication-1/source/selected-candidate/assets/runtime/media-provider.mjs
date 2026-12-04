/** Offline contracts and fixtures only. No live provider APIs, credentials, or payments. */
export class ProviderError extends Error {
  constructor(code, message, { retryable = false, retryAfterMs, accepted = false } = {}) {
    super(message); this.name = 'ProviderError'; this.code = code;
    this.retryable = retryable; this.retryAfterMs = retryAfterMs; this.accepted = accepted;
  }
}

const units = (value, label) => {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`${label} must be a nonnegative safe integer`);
  return value;
};

/** Accounting evidence is not spending authorization or a provider-side spending cap. */
export class BudgetLedger {
  #approved; #committed = 0; #actual = 0; #refunded = 0; #entries = new Map(); #scope; #unit;
  constructor({ approved, scope, unit = 'credits' }) {
    this.#approved = units(approved, 'approved');
    if (typeof scope !== 'string' || !scope.trim() || typeof unit !== 'string' || !unit.trim()) throw new TypeError('Approval scope and unit required');
    this.#scope = scope; this.#unit = unit;
  }
  reserve(id, maximum) {
    units(maximum, 'maximum');
    if (typeof id !== 'string' || !id || this.#entries.has(id)) throw new Error('Unique reservation ID required');
    if (this.snapshot().reservationOverruns.length) throw new RangeError('Unresolved reservation cost overrun');
    if (maximum > this.snapshot().remaining) throw new RangeError('Approved allowance exceeded');
    this.#entries.set(id, { maximum, status: 'reserved', actual: 0, refunded: 0 });
    this.#committed += maximum;
    return this.snapshot();
  }
  settle(id, actual) {
    units(actual, 'actual');
    const entry = this.#entry(id, 'reserved');
    // Record an unexpected real charge truthfully; never erase it to preserve a passing cap.
    if (!Number.isSafeInteger(this.#actual + actual) || !Number.isSafeInteger(this.#approved - (this.#committed - entry.maximum) - (this.#actual + actual - this.#refunded))) throw new RangeError('Accounting overflow');
    entry.status = 'settled'; entry.actual = actual;
    this.#committed -= entry.maximum; this.#actual += actual;
    return this.snapshot();
  }
  release(id) {
    const entry = this.#entry(id, 'reserved');
    entry.status = 'released'; this.#committed -= entry.maximum;
    return this.snapshot();
  }
  refund(id, amount) {
    units(amount, 'refund');
    const entry = this.#entry(id, 'settled');
    if (amount > entry.actual - entry.refunded) throw new RangeError('Refund exceeds recorded charge');
    entry.refunded += amount; this.#refunded += amount;
    return this.snapshot();
  }
  #entry(id, expected) {
    const entry = this.#entries.get(id);
    if (!entry || entry.status !== expected) throw new Error(`Reservation must be ${expected}`);
    return entry;
  }
  snapshot() {
    const remaining = this.#approved - this.#committed - (this.#actual - this.#refunded);
    const reservationOverruns = [...this.#entries].filter(([, entry]) => entry.status === 'settled' && entry.actual - entry.refunded > entry.maximum)
      .map(([id, entry]) => Object.freeze({ id, maximum: entry.maximum, actual: entry.actual, refunded: entry.refunded, exposure: entry.actual - entry.refunded - entry.maximum }));
    return Object.freeze({ approved: this.#approved, committed: this.#committed, actual: this.#actual,
      refunded: this.#refunded, remaining, overBudget: remaining < 0, reservationOverruns: Object.freeze(reservationOverruns), scope: this.#scope, unit: this.#unit });
  }
}

const canonical = value => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
};
const clone = value => structuredClone(value);
const MAX_ASSET_DIMENSION = 16384;
const dimension = value => Number.isSafeInteger(value) && value > 0 && value <= MAX_ASSET_DIMENSION;

function finiteJson(value, ancestors = new Set(), depth = 0) {
  if (depth > 32) throw new ProviderError('INVALID_REQUEST', 'Metadata nesting exceeds 32');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object' || ancestors.has(value)) throw new ProviderError('INVALID_REQUEST', 'Metadata must be finite, acyclic JSON data');
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new ProviderError('INVALID_REQUEST', 'Metadata objects must be plain JSON objects');
  if (Object.getOwnPropertySymbols(value).length || Object.values(Object.getOwnPropertyDescriptors(value)).some(desc => desc.get || desc.set)) throw new ProviderError('INVALID_REQUEST', 'Metadata cannot contain symbols or accessors');
  if (Array.isArray(value) && Object.getOwnPropertyNames(value).some(key => key !== 'length'
      && (!/^(0|[1-9]\d*)$/.test(key) || !Number.isSafeInteger(Number(key)) || Number(key) >= value.length))) throw new ProviderError('INVALID_REQUEST', 'JSON arrays cannot contain named properties');
  ancestors.add(value);
  for (const child of Array.isArray(value) ? value : Object.values(value)) finiteJson(child, ancestors, depth + 1);
  ancestors.delete(value);
}

/** Deterministic test adapter. mock:// assets are metadata fixtures, never generated media. */
export class MockMediaProvider {
  #jobs = new Map(); #keys = new Map(); #next = 1; #attempt = 0; #capabilities; #plans; #submitErrors;
  constructor({ kinds = ['image', 'video'], features = ['referenceImage', 'startFrame', 'endFrame', 'seed'],
    cancellation = true, maxDurationSeconds = 10, resolutions = ['720p', '1080p'], plans = [], submitErrors = [] } = {}) {
    if (!Array.isArray(kinds) || !kinds.length || kinds.some(kind => !['image', 'video'].includes(kind))) throw new TypeError('Advertise supported image/video kinds');
    if (!Array.isArray(features) || features.some(feature => !['referenceImage', 'startFrame', 'endFrame', 'seed', 'cameraControl'].includes(feature))) throw new TypeError('Unknown mock feature');
    if (typeof cancellation !== 'boolean' || !Number.isFinite(maxDurationSeconds) || maxDurationSeconds <= 0 || !Array.isArray(resolutions) || !resolutions.length || resolutions.some(value => typeof value !== 'string' || !value)) throw new TypeError('Invalid provider capabilities');
    if (!Array.isArray(plans) || !Array.isArray(submitErrors)) throw new TypeError('Fixture plans must be arrays');
    for (const plan of plans) {
      if (plan.outcome !== undefined && !['succeeded', 'failed'].includes(plan.outcome)) throw new TypeError('Unsupported mock outcome');
      units(plan.actualUnits ?? 0, 'actualUnits'); units(plan.cancelUnits ?? 0, 'cancelUnits');
    }
    this.#capabilities = { provider: 'offline-mock', live: false, kinds: [...kinds], features: [...features], cancellation,
      maxDurationSeconds, resolutions: [...resolutions], maxAssetDimension: MAX_ASSET_DIMENSION, unit: 'mock-credits' };
    this.#plans = clone(plans); this.#submitErrors = clone(submitErrors);
  }
  discoverCapabilities() { return clone(this.#capabilities); }
  #validate(request, kindOverride) {
    if (!request || typeof request !== 'object' || Array.isArray(request) || ![Object.prototype, null].includes(Object.getPrototypeOf(request))) throw new ProviderError('INVALID_REQUEST', 'Request must be a plain JSON object');
    finiteJson(request);
    // Validate the original object before reading fields or spreading it. Normalizing
    // first would execute accessors and erase a non-plain object's prototype.
    if (kindOverride !== undefined) request = { ...request, kind: kindOverride };
    if (!this.#capabilities.kinds.includes(request.kind)) throw new ProviderError('UNSUPPORTED_KIND', 'Media kind unsupported');
    const allowed = ['kind', 'prompt', 'aspectRatio', 'durationSeconds', 'resolution', ...this.#capabilities.features];
    for (const key of Object.keys(request)) if (!allowed.includes(key)) throw new ProviderError('UNSUPPORTED_CAPABILITY', `${key} unsupported`);
    if (typeof request.prompt !== 'string' || !request.prompt.trim()) throw new ProviderError('INVALID_REQUEST', 'Prompt required');
    if (request.aspectRatio !== undefined && !/^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/.test(request.aspectRatio)) throw new ProviderError('INVALID_REQUEST', 'Numeric aspect ratio required');
    if (request.aspectRatio) {
      const parts = request.aspectRatio.split(':').map(Number);
      const height = request.resolution === '1080p' ? 1080 : 720;
      const width = Math.round(height * (parts[0] / parts[1]));
      if (parts.some(part => !Number.isFinite(part) || part <= 0) || !dimension(width)) throw new ProviderError('INVALID_REQUEST', 'Ratio must produce finite positive dimensions within mock capability bounds');
    }
    if (request.durationSeconds !== undefined && (request.kind !== 'video' || !Number.isFinite(request.durationSeconds) || request.durationSeconds <= 0 || request.durationSeconds > this.#capabilities.maxDurationSeconds)) throw new ProviderError('UNSUPPORTED_DURATION', 'Duration unsupported');
    if (request.resolution !== undefined && !this.#capabilities.resolutions.includes(request.resolution)) throw new ProviderError('UNSUPPORTED_RESOLUTION', 'Resolution unsupported');
    if (request.seed !== undefined && !Number.isSafeInteger(request.seed)) throw new ProviderError('INVALID_REQUEST', 'Integer seed required');
    for (const key of ['startFrame', 'endFrame']) if (request[key] !== undefined && (request.kind !== 'video' || typeof request[key] !== 'string' || !request[key])) throw new ProviderError('INVALID_REQUEST', `${key} requires a video asset reference`);
    if (request.referenceImage !== undefined && (typeof request.referenceImage !== 'string' || !request.referenceImage)) throw new ProviderError('INVALID_REQUEST', 'Image asset reference required');
    if (request.cameraControl !== undefined && (request.kind !== 'video' || !request.cameraControl || typeof request.cameraControl !== 'object' || Array.isArray(request.cameraControl))) throw new ProviderError('INVALID_REQUEST', 'Camera metadata requires a video and object');
    return clone(request);
  }
  estimateCost(request) {
    this.#validate(request);
    return { maximumUnits: request.kind === 'video' ? 20 : 5, unit: 'mock-credits', binding: false, live: false };
  }
  generateImage(request, options) { return this.submit(this.#validate(request, 'image'), options); }
  generateVideo(request, options) { return this.submit(this.#validate(request, 'video'), options); }
  submit(request, { idempotencyKey } = {}) {
    const normalized = this.#validate(request);
    if (typeof idempotencyKey !== 'string' || !idempotencyKey) throw new ProviderError('IDEMPOTENCY_REQUIRED', 'Explicit idempotency key required');
    const previous = this.#keys.get(idempotencyKey), fingerprint = canonical(normalized);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new ProviderError('IDEMPOTENCY_CONFLICT', 'Key reused for a different request');
      return this.#view(this.#jobs.get(previous.id));
    }
    const failure = this.#submitErrors[this.#attempt++];
    if (failure) throw new ProviderError(failure.code ?? 'RATE_LIMIT', failure.message ?? 'Mock submit failure', failure);
    const id = `mock-${this.#next++}`;
    const plan = this.#plans.shift() ?? { outcome: 'succeeded', actualUnits: this.estimateCost(request).maximumUnits };
    units(plan.actualUnits ?? 0, 'actualUnits');
    const job = { id, request: normalized, state: 'queued', polls: 0, plan, actualUnits: null };
    this.#jobs.set(id, job); this.#keys.set(idempotencyKey, { id, fingerprint });
    return this.#view(job);
  }
  getJobStatus(id) {
    const job = this.#job(id);
    if (['succeeded', 'failed', 'cancelled'].includes(job.state)) return this.#view(job);
    job.polls += 1;
    if (job.polls === 1) job.state = 'running';
    else {
      job.state = job.plan.outcome === 'failed' ? 'failed' : 'succeeded';
      job.actualUnits = job.plan.actualUnits ?? 0;
    }
    return this.#view(job);
  }
  cancelJob(id) {
    if (!this.#capabilities.cancellation) throw new ProviderError('UNSUPPORTED_CAPABILITY', 'Cancellation unsupported');
    const job = this.#job(id);
    if (job.state === 'queued' || job.state === 'running') {
      job.state = 'cancelled'; job.actualUnits = job.plan.cancelUnits ?? 0;
      units(job.actualUnits, 'cancelUnits');
    }
    return this.#view(job);
  }
  retrieveAsset(id) {
    const job = this.#job(id);
    if (job.state !== 'succeeded') throw new ProviderError('ASSET_NOT_READY', 'Only a successful job has an asset', { accepted: true });
    const height = job.request.resolution === '1080p' ? 1080 : 720;
    const ratio = (job.request.aspectRatio ?? '16:9').split(':').map(Number);
    return { id: `${id}-asset`, uri: `mock://${id}/fixture`, synthetic: true, provider: 'offline-mock',
      model: 'deterministic-fixture-v1', mediaType: job.request.kind, width: Math.round(height * (ratio[0] / ratio[1])), height,
      durationSeconds: job.request.kind === 'video' ? (job.request.durationSeconds ?? 5) : null,
      provenance: { jobId: id, request: clone(job.request), generatedMedia: false } };
  }
  validateAsset(asset) {
    return { valid: Boolean(asset?.synthetic === true && asset?.provider === 'offline-mock' && dimension(asset?.width) && dimension(asset?.height)),
      scope: 'mock-metadata-only', visualQualityVerified: false, continuityVerified: false };
  }
  #job(id) {
    const job = this.#jobs.get(id);
    if (!job) throw new ProviderError('UNKNOWN_JOB', 'Job not found');
    return job;
  }
  #view(job) {
    return { id: job.id, state: job.state, actualUnits: job.actualUnits, unit: 'mock-credits', live: false,
      error: job.state === 'failed' ? { code: job.plan.code ?? 'GENERATION_FAILED', retryable: Boolean(job.plan.retryable) } : null };
  }
}
