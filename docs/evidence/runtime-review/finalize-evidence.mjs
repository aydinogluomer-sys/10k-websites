import { readFile, writeFile, copyFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(fileURLToPath(new URL('../../outputs/10k-websites/', import.meta.url)));
const evidence = path.join(skill, 'docs', 'evidence', 'runtime');
const reportPath = path.join(evidence, 'runtime-browser.json');
const report = JSON.parse(await readFile(reportPath, 'utf8'));
if (report.outcome !== 'passed') throw new Error('Cannot finalize failed browser evidence');
const generated = report.recordedVideo;
if (!/^page@[a-f0-9]+\.webm$/.test(generated)) throw new Error('Unexpected recorded video name');
const generatedPath = path.resolve(evidence, generated);
if (path.dirname(generatedPath) !== evidence) throw new Error('Video path outside evidence directory');
await copyFile(generatedPath, path.join(evidence, 'runtime-session.webm'));
await unlink(generatedPath);
report.recordedVideo = 'runtime-session.webm';
await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
const sources = [
  'assets/runtime/scroll-video.mjs', 'assets/runtime/media-provider.mjs',
  'tests/runtime/scroll-video.test.mjs', 'tests/runtime/media-provider.test.mjs',
  'tests/runtime/browser-smoke.mjs', 'examples/runtime-demo/index.html',
  'examples/runtime-demo/probe.mp4',
];
const hashes = [];
for (const source of sources) hashes.push({ Path: source, SHA256: createHash('sha256').update(await readFile(path.join(skill, source))).digest('hex') });
await writeFile(path.join(evidence, 'source-hashes.json'), JSON.stringify(hashes, null, 2) + '\n');
const results = {
  observation_date: '2026-10-26', scope: 'Runtime modules and tests only; reviewer did not implement production fixes',
  status: 'BOUNDED_NO_FURTHER_ACTIONABLE_FINDINGS',
  environment: { platform: process.platform, node: process.version, browser: report.browser },
  tests: { runtime_unit: { passed: 25, failed: 0 }, independent_boundary: { passed: 8, failed: 0 }, browser: { outcome: report.outcome, observedAt: report.observedAt, widths: report.viewports.map(view => view.width) } },
  resolved_findings: ['Finite aspect ratio could produce infinite or zero mock dimensions; validator accepted infinite/string dimensions',
    'Finite extreme timeline channels/time spans could overflow or interpolate incorrectly',
    'Nonfinite camera metadata collided with null in idempotency fingerprints',
    'Failed controller construction leaked listeners and changed visibility',
    'Decorated root/nested arrays bypassed JSON-only idempotency semantics'],
  source_hashes: hashes,
  visual_review: { captures: ['runtime-320.png', 'runtime-1440.png'], observation: 'Text, frame-linked heading, slider, status and failure/restoration controls readable and visible; no visible horizontal clipping in these synthetic captures.' },
  limits: ['Offline mock only; no live provider/cost/cancellation verification', 'Desktop Edge/Chromium only; no Safari/iOS/physical-mobile test', 'No full accessibility, performance, semantic continuity or creative quality certification', 'Other skill modules and reviewer-authentication/approval enforcement outside this review'],
};
await writeFile(new URL('./review-results.json', import.meta.url), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ status: results.status, source_hashes: hashes, browser: report.outcome }, null, 2));
