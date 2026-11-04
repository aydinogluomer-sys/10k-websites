// Optional real-browser probe. Install Playwright separately; no dependency download occurs here.
import { createServer } from 'node:http';
import { readFile, realpath, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = await realpath(fileURLToPath(new URL('../../', import.meta.url)));
const output = process.env.RUNTIME_EVIDENCE_DIR ? path.resolve(process.env.RUNTIME_EVIDENCE_DIR) : null;
if (output) await mkdir(output, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const filename = await realpath(path.resolve(root, `.${pathname}`));
    if (!filename.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    const body = await readFile(filename);
    const headers = { 'Content-Type': mime[path.extname(filename)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
    if (range) {
      const start = Number(range[1]), end = Math.min(Number(range[2] || body.length - 1), body.length - 1);
      if (start > end || start >= body.length) { response.writeHead(416, { 'Content-Range': `bytes */${body.length}` }).end(); return; }
      response.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${body.length}` });
      response.end(body.subarray(start, end + 1));
    } else { response.writeHead(200, { ...headers, 'Content-Length': body.length }); response.end(body); }
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser, context, recording;
const report = { fixture: 'synthetic-scroll-video', observedAt: new Date().toISOString(), viewports: [], checks: [], browser: null,
  limitations: ['Desktop Chromium only; no real mobile device, Safari/iOS, throttled network or GPU measurements.', 'Composition callbacks are best-effort frame metadata, not photographed display pixels.', 'No creative-quality or award-readiness claim.'] };
try {
  browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  report.browser = browser.version();
  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference',
    ...(output ? { recordVideo: { dir: output, size: { width: 1280, height: 800 } } } : {}) });
  const page = await context.newPage(); recording = page.video();
  const errors = [], failedResponses = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) failedResponses.push({ url: new URL(response.url()).pathname, status: response.status() }); });
  await page.goto(`http://127.0.0.1:${server.address().port}/examples/runtime-demo/index.html`);
  await page.waitForFunction(() => window.__runtimeDemo?.frames.some(frame => frame.source === 'presented-frame'));
  await page.locator('#progress').focus(); await page.keyboard.press('End');
  await page.waitForFunction(() => window.__runtimeDemo.frames.at(-1)?.mediaTime > 3.8);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => window.__runtimeDemo.frames.at(-1)?.mediaTime < .1);
  report.checks.push('Keyboard-driven end/home seeks update presented-frame telemetry.');
  await page.evaluate(() => { for (const p of [.8, .2, .9, .1]) window.__runtimeDemo.controller.setProgress(p); });
  await page.waitForFunction(() => Math.abs(window.__runtimeDemo.frames.at(-1)?.mediaTime - .4) < .1);
  report.checks.push('Rapid/reverse target burst settles near the latest requested media time.');
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const geometry = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, headingVisible: document.querySelector('h1').getBoundingClientRect().width > 0 }));
    assert.ok(geometry.scrollWidth <= geometry.width, `Horizontal overflow at ${width}`); assert.ok(geometry.headingVisible);
    if (output) await page.screenshot({ path: path.join(output, `runtime-${width}.png`), fullPage: true });
    report.viewports.push({ width, height: 900, horizontalOverflow: false });
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => window.__runtimeDemo.controller.snapshot().reduced && !document.querySelector('.static-media').hidden);
  assert.equal(await page.locator('#film').isVisible(), false);
  assert.equal(await page.locator('#progress').isVisible(), true);
  report.checks.push('Reduced motion selects static composition and leaves semantic controls visible.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => window.__runtimeDemo.controller.snapshot().mode === 'active');
  await page.locator('#missing').click();
  await page.waitForFunction(() => window.__runtimeDemo.controller.snapshot().failed && !document.querySelector('.static-media').hidden);
  assert.equal(await page.locator('#film').isVisible(), false);
  report.checks.push('Missing video selects static composition with no JavaScript exception.');
  await page.locator('#restore').click();
  await page.waitForFunction(() => window.__runtimeDemo.controller.snapshot().mode === 'active');
  report.presentedFrameSamples = await page.evaluate(() => window.__runtimeDemo.frames);
  const frameCount = await page.evaluate(() => { window.__runtimeDemo.controller.dispose(); return window.__runtimeDemo.frames.length; });
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.__runtimeDemo.frames.length), frameCount);
  report.checks.push('Resource replacement restores the film; disposal stops frame callbacks.');
  assert.deepEqual(errors, []);
  assert.ok(failedResponses.every(item => item.url.endsWith('/missing.mp4') || item.url === '/favicon.ico'));
  report.expectedMissingMedia = failedResponses.filter(item => item.url.endsWith('/missing.mp4'));
  report.outcome = 'passed';
} catch (error) { report.outcome = 'failed'; report.error = error.message; process.exitCode = 1; }
finally {
  if (context) await context.close();
  if (recording) report.recordedVideo = path.basename(await recording.path());
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
  if (output) await writeFile(path.join(output, 'runtime-browser.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
