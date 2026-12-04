// Serial browser acceptance for the three authored reference projects.
// Uses an already installed Playwright and browser; never downloads a dependency.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat, mkdir, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2), options = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) options[args[i].slice(2)] = args[++i];
  else positional.push(args[i]);
}
const modulePath = options.playwright || positional[0] || process.env.PLAYWRIGHT_MODULE || 'playwright';
const chrome = options.chrome || positional[1] || process.env.CHROME_EXECUTABLE;
const output = path.resolve(options.output || path.join(os.tmpdir(), '10k-showcases-' + Date.now()));
const relativeOutput = path.relative(path.resolve(repo), output);
assert(relativeOutput && (relativeOutput === '..' || relativeOutput.startsWith('..' + path.sep) || path.isAbsolute(relativeOutput)), 'Evidence output must be outside the source repository');
await mkdir(path.dirname(output), { recursive: true });
// An existing attempt is immutable; refuse before writing any snapshot or capture.
await mkdir(output);
// Freeze runnable inputs before importing/launching the browser. Historical runs are never reconstructed.
const frozenFiles = [], snapshotRoot = path.join(output, 'source-snapshot');
async function freezeTree(relative) {
  for (const entry of await readdir(path.join(repo, relative), { withFileTypes: true })) {
    const name = path.posix.join(relative, entry.name);
    if (entry.isDirectory()) await freezeTree(name);
    else if (entry.isFile()) {
      const bytes = await readFile(path.join(repo, name));
      await mkdir(path.dirname(path.join(snapshotRoot, name)), { recursive: true });
      await writeFile(path.join(snapshotRoot, name), bytes);
      frozenFiles.push({path:name,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
    }
  }
}
for (const directory of ['examples/showcases','tests/showcases','assets/runtime']) await freezeTree(directory);
const snapshot = {capturedAt:new Date().toISOString(),timing:'Before browser launch',files:frozenFiles};
await writeFile(path.join(snapshotRoot,'snapshot.json'),JSON.stringify(snapshot,null,2)+'\n');
let imported;
try {
  const info = await stat(modulePath).catch(() => null);
  imported = await import(info?.isDirectory() ? pathToFileURL(path.join(modulePath, 'index.mjs')).href : path.isAbsolute(modulePath) ? pathToFileURL(modulePath).href : modulePath);
} catch (error) { throw Error('Provide an existing Playwright directory using --playwright. No automatic install: ' + error.message); }
const { chromium } = imported.chromium ? imported : imported.default;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const server = createServer(async (req, res) => {
  try {
    if (req.url.split('?')[0] === '/favicon.ico') { res.writeHead(204).end(); return; }
    let relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '');
    let target = path.resolve(repo, relative || 'index.html');
    if (!target.startsWith(path.resolve(repo) + path.sep)) { res.writeHead(403).end(); return; }
    if ((await stat(target)).isDirectory()) target = path.join(target, 'index.html');
    const data = await readFile(target), type = mime[path.extname(target)] || 'application/octet-stream';
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
      if (start > end) { res.writeHead(416).end(); return; }
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${data.length}`, 'content-length': end - start + 1 }).end(data.subarray(start, end + 1));
    } else res.writeHead(200, { 'content-type': type, 'content-length': data.length, 'accept-ranges': 'bytes' }).end(data);
  } catch { res.writeHead(404).end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/examples/showcases`;
const report = { version: 1, sourceSnapshot: { path:'source-snapshot', capturedAt:snapshot.capturedAt, timing:snapshot.timing, files:frozenFiles.length }, startedAt: new Date().toISOString(), browser: null, environment: { node: process.version, platform: process.platform, widths: [320, 390, 768, 1024, 1440, 1920], height: 900, deviceScaleFactor: 1, physicalDevice: false, screenReader: false }, cases: [], failures: [], captures: [], sourceHashes: {} };
const browser = await chromium.launch({ headless: true, ...(chrome ? { executablePath: chrome } : {}), args: ['--disable-gpu', '--disable-dev-shm-usage'] });
report.browser = browser.version();
let context, page, pageErrors, consoleErrors;
const active = async selector => page.evaluate(s => document.activeElement === document.querySelector(s), selector);
async function capture(name, selector) {
  const overflow = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  assert(overflow.document <= overflow.viewport + 1, 'Horizontal overflow in ' + name + ': ' + JSON.stringify(overflow));
  const file = path.join(output, name + '.png');
  if (selector) await page.locator(selector).screenshot({ path: file, animations: 'disabled', timeout: 15000 });
  else await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 15000 });
  report.captures.push({ name, path: file, relativePath:name+'.png', overflow }); return file;
}
async function start(mode, width, { reduced = false, javaScriptEnabled = true } = {}) {
  if (context) await context.close();
  context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: reduced ? 'reduce' : 'no-preference', deviceScaleFactor: 1, javaScriptEnabled, acceptDownloads: true });
  page = await context.newPage(); pageErrors = []; consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  return base + '/' + mode + '/';
}
async function record(name, action) {
  try {
    const details = await action();
    assert.deepEqual(pageErrors, [], 'Uncaught browser errors');
    report.cases.push({ name, status: 'PASS', ...(details || {}), consoleErrors }); console.log('PASS ' + name);
  } catch (error) {
    const file = page ? path.join(output, name + '-FAIL.png') : null;
    if (page) await page.screenshot({path:file,fullPage:true,animations:'disabled'}).catch(()=>{});
    const overflowNodes = page ? await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(element=>{const r=element.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).slice(0,20).map(element=>({tag:element.tagName,id:element.id,class:element.className,text:element.textContent.slice(0,100),right:element.getBoundingClientRect().right}))).catch(()=>[]) : [];
    report.cases.push({ name, status: 'FAIL', error: error.stack, capture: file, overflowNodes, consoleErrors });
    report.failures.push(name); console.error('FAIL ' + name + ': ' + error.message);
  }
}
async function waitReady(mode) {
  await page.waitForFunction(mode => window.__showcase && (mode === 'cinematic' || (mode === 'editorial' ? document.querySelectorAll('.article-card').length === 6 : document.querySelectorAll('.task-select').length === 4)), mode);
}
async function keyboardEntry() {
  await page.keyboard.press('Tab');
  assert(await active('.skip'), 'First keyboard stop must be skip link');
  const outline = await page.locator('.skip').evaluate(element => getComputedStyle(element).outlineStyle);
  assert.notEqual(outline, 'none');
  await page.keyboard.press('Enter');
}
async function gatedResource(url, initialAction) {
  let release, intercepted;
  const pending = new Promise(resolve => { release = resolve; });
  const requested = new Promise(resolve => { intercepted = resolve; });
  await page.route('**/' + url, async route => { intercepted(); await pending; await route.continue(); }, { times: 1 });
  await initialAction(); await requested;
  return release;
}
try {
  for (const mode of ['cinematic', 'editorial', 'dashboard']) {
    for (const width of report.environment.widths) {
      await record(mode + '-' + width + '-journey', async () => {
        const url = await start(mode, width);
        const resource = mode === 'cinematic' ? 'rotor.mp4' : mode === 'editorial' ? 'articles.json' : 'tasks.json';
        const release = await gatedResource(resource, () => page.goto(url, { waitUntil: 'domcontentloaded' }));
        await page.waitForFunction(() => Boolean(window.__showcase));
        if (mode === 'cinematic') assert(await page.locator('#film-progress').isDisabled());
        else assert(await page.locator(mode === 'editorial' ? '#reload' : '#refresh').isDisabled());
        await capture(mode + '-' + width + '-loading'); release();
        await waitReady(mode);
        if (mode === 'cinematic') await page.waitForFunction(() => window.__showcase.controller.snapshot().mode === 'active');
        await capture(mode + '-' + width + '-initial'); await keyboardEntry();
        if (mode === 'cinematic') {
          await page.locator('input[name=material][value="Çelik"]').check();
          await page.locator('input[name=finish][value="Grafit"]').check();
          assert.equal(await page.locator('#preview-caption').textContent(), 'Çelik · Grafit görünüm');
          assert((await page.locator('#selection-summary').textContent()).includes('Çelik · Grafit'));
          const geometry = await page.evaluate(() => {
            const preview = document.querySelector('.config-preview').getBoundingClientRect(), control = document.querySelector('.config-controls').getBoundingClientRect();
            return { preview: { x: preview.x, y: preview.y, right: preview.right, bottom: preview.bottom }, control: { x: control.x, y: control.y } };
          });
          if (width > 600) assert(geometry.control.y < geometry.preview.bottom && geometry.control.x >= geometry.preview.right - 1, 'Preview must remain beside material controls');
          else assert(geometry.control.y >= geometry.preview.bottom - 1 && geometry.control.y - geometry.preview.bottom < 50, 'Mobile controls must immediately follow preview');
          await capture(mode + '-' + width + '-selection', '#configure');
          await page.locator('#project').fill('   '); await page.locator('#request-form button').click();
          assert(await page.locator('#form-error').isVisible()); assert(await active('#project'));
          await capture(mode + '-' + width + '-validation', '#request');
          const longName = 'İstanbul Atölyesi — Ortak Üretim ve Malzeme Araştırması';
          await page.locator('#project').fill(longName); await page.locator('#note').fill('Çelik ve grafit seçiminin çalışma dosyasında korunmasını incele.');
          await page.locator('#request-form button').click();
          assert(await page.locator('#request-form button').isDisabled());
          await page.waitForSelector('#form-success', { state: 'visible' }); assert(await active('#form-success'));
          assert((await page.locator('#confirmed-selection').textContent()).includes(longName + ' · Çelik · Grafit'));
          const fileText = await page.locator('#download-file').evaluate(async link => (await fetch(link.href)).text());
          assert(fileText.includes('Malzeme görünümü: Çelik') && fileText.includes('Yüzey: Grafit'));
          const download = page.waitForEvent('download'); await page.locator('#download-file').click(); assert.equal((await download).suggestedFilename(), 'axis-rotor-calisma.txt');
          await capture(mode + '-' + width + '-success', '#request');
          return { geometry, downloadedSelection: 'Çelik / Grafit', stateCoverage: ['media-loading', 'selection', 'validation-error', 'preparing-disabled', 'download-success'] };
        }
        if (mode === 'editorial') {
          await page.locator('[data-category="Söyleşi"]').click();
          assert.equal(await page.locator('.article-card').count(), 1);
          const cardWidth = (await page.locator('.article-card').boundingBox()).width, available = (await page.locator('#articles').boundingBox()).width;
          assert(cardWidth >= available * .95, 'Single result must use available archive width');
          await capture(mode + '-' + width + '-one', '#index');
          await page.locator('.article-actions button').click(); assert.equal(await page.locator('#saved-count').textContent(), '1');
          await page.locator('.article-actions>a').click();
          assert.equal(await page.locator('#reader-title').textContent(), 'Aynı masanın etrafında'); assert(await active('#reader-title'));
          assert((await page.locator('#reader-body').textContent()).includes('gerçek bir kişiyle yapılmış röportaj değildir'));
          await capture(mode + '-' + width + '-reading', '#reader');
          await page.locator('#search').fill('bulunmayacak-örnek'); assert(await page.locator('#empty').isVisible());
          await capture(mode + '-' + width + '-zero', '#index');
          await page.locator('#clear-filters').click(); assert.equal(await page.locator('.article-card').count(), 6); assert(await active('#search'));
          await page.locator('#reading-list button').click(); assert.equal(await page.locator('#saved-count').textContent(), '0'); assert(await active('#reading h2'));
          // Real fetch failure, retained static article, explicit retry.
          await page.route('**/articles.json', route => route.fulfill({ status: 503, body: '{}' }), { times: 1 });
          await page.locator('#reload').click(); await page.waitForSelector('#load-error', { state: 'visible' });
          await capture(mode + '-' + width + '-error', '#index');
          await page.locator('#retry').focus(); await page.keyboard.press('Enter'); await waitReady(mode);
          assert(await active('#search')); assert(!(await page.locator('#load-error').isVisible()));
          await capture(mode + '-' + width + '-recovered', '#index');
          return { singleResultRatio: cardWidth / available, stateCoverage: ['loading-disabled', 'one-result', 'zero-result', 'reading', 'saved', 'removed-focus', 'fetch-error', 'retry-success'] };
        }
        // Dashboard: actual list mutation, next-focus, dialogs and all-done empty state.
        const criticalFonts=await page.evaluate(()=>Object.fromEntries(['.task-select','.task-select small','.date','.priority','th'].map(selector=>[selector,parseFloat(getComputedStyle(document.querySelector(selector)).fontSize)])));
        assert(criticalFonts['.task-select']>=14,'The agreed critical task-title scale is14 CSS px');
        for(const selector of ['.task-select small','.date','.priority','th'])assert(criticalFonts[selector]>=12,'The agreed critical metadata scale is12 CSS px: '+selector);
        const defaultHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
        if (width >= 1440) assert(defaultHeight <= 900, 'Desktop dashboard must fit the brief at 900px height');
        await page.locator('.task-select').first().click(); assert(await active('#detail-title'));
        await page.locator('#complete').click(); assert.equal(await page.locator('.task-select').count(), 3);
        assert(await active('.task-select'), 'Completion must move focus to the next remaining task');
        assert.equal(await page.locator('.task-select[aria-pressed=true]').count(), 1);
        await capture(mode + '-' + width + '-acknowledged');
        await page.locator('[data-filter="completed"]').click(); assert(await page.locator('#complete').isDisabled());
        await capture(mode + '-' + width + '-completed', '#queue');
        await page.locator('[data-filter="open"]').click();
        await page.locator('#new-open').click(); assert(await page.locator('#new-dialog').isVisible());
        for(let tab=0;tab<8;tab++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.querySelector('#new-dialog').contains(document.activeElement)), 'New task dialog must contain keyboard focus');}
        await page.keyboard.press('Escape'); assert(await active('#new-open'));
        await page.locator('#new-open').click(); await page.locator('#task-title').fill('   ');
        await page.locator('#new-form button[type=submit]').click(); assert(await page.locator('#task-error').isVisible()); assert(await active('#task-title'));
        await capture(mode + '-' + width + '-dialog-error');
        const longTitle = 'İstanbul ortak atölyesinin haftalık malzeme değerlendirme ve sevkiyat notlarını gözden geçir';
        await page.locator('#task-title').fill(longTitle); await page.locator('#task-priority').selectOption('Yüksek');
        await page.locator('#new-form button[type=submit]').click();
        assert(!(await page.locator('#new-dialog').isVisible())); assert(await active('.task-select[aria-pressed=true]'));
        assert.equal(await page.locator('#detail-title').textContent(), longTitle);
        await capture(mode + '-' + width + '-created');
        await page.locator('#help-open').click(); for(let tab=0;tab<4;tab++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.querySelector('#help-dialog').contains(document.activeElement)), 'Help dialog must contain keyboard focus');} await page.keyboard.press('Escape'); assert(await active('#help-open'));
        // A refresh preserves a newly created record and completed state.
        await page.locator('#refresh').click(); await page.waitForFunction(() => document.querySelector('#refresh').disabled === false);
        assert(await active('#refresh'),'Ordinary refresh must restore focus after reenabling its initiator');
        assert((await page.locator('#tasks').textContent()).includes(longTitle));
        await page.route('**/tasks.json', route => route.fulfill({ status: 503, body: '{}' }), { times: 1 });
        await page.locator('#refresh').click(); await page.waitForSelector('#load-error', { state: 'visible' });
        assert(await active('#retry'),'Failed ordinary refresh must focus the available retry action');
        assert((await page.locator('#tasks').textContent()).includes(longTitle));
        await capture(mode + '-' + width + '-error', '#queue');
        await page.locator('#retry').focus(); await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.querySelector('#refresh').disabled === false && document.querySelector('#load-error').hidden);
        assert(await active('#refresh'), 'Retry must restore focus to an enabled stable control');
        while (await page.locator('.quick-complete').count()) await page.locator('.quick-complete').first().click();
        assert(await page.locator('#empty').isVisible()); assert(await active('#new-open')); assert(await page.locator('#detail-none').isVisible());
        await capture(mode + '-' + width + '-empty', '#queue');
        return { criticalFonts, defaultHeight, stateCoverage: ['loading-disabled', 'normal-refresh-focus', 'selection-focus', 'acknowledged-next-focus', 'completed-disabled', 'dialog-validation', 'dialog-escape-restore', 'created-success', 'preserved-refresh', 'fetch-error', 'retry-focus', 'all-complete-empty'] };
      });
      await record(mode + '-' + width + '-reduced', async () => {
        const url = await start(mode, width, { reduced: true }); await page.goto(url); await waitReady(mode);
        if (mode === 'cinematic') {
          assert(await page.locator('#poster').isVisible()); assert(await page.locator('#film-progress').isDisabled());
          assert.equal(await page.locator('#film').getAttribute('src'), null, 'Reduced motion must not fetch the film');
          assert(await page.locator('#request-form button').isVisible());
        }
        await capture(mode + '-' + width + '-reduced');
        return { preference: 'prefers-reduced-motion: reduce' };
      });
    }
    for (const width of [390, 1440]) await record(mode + '-' + width + '-nojs', async () => {
      const url = await start(mode, width, { javaScriptEnabled: false }); await page.goto(url);
      assert(await page.locator('noscript').isVisible()); assert(await page.locator('h1').isVisible());
      assert(await page.locator('footer a').count()); await capture(mode + '-' + width + '-nojs');
      return { semanticStaticFallback: true };
    });
  }
  await record('cinematic-media-failure-retry-scrub', async () => {
    const url = await start('cinematic', 1440);
    await page.route('**/rotor.mp4', route => route.abort(), { times: 1 }); await page.goto(url);
    await page.waitForSelector('#film-retry', { state: 'visible' }); assert(await page.locator('#poster').isVisible());
    await capture('cinematic-missing-media', '.story');
    await page.locator('#film-retry').click(); await page.waitForFunction(() => window.__showcase.controller.snapshot().mode === 'active');
    await page.locator('#film-progress').scrollIntoViewIfNeeded();
    const samples = [];
    for (const progress of [100, 750, 250, 1000, 500, 500]) {
      await page.locator('#film-progress').fill(String(progress)); await page.locator('#film-progress').dispatchEvent('input');
      await page.waitForFunction(p => !document.querySelector('#film').seeking && Math.abs(document.querySelector('#film').currentTime - p / 1000 * 4) < .06, progress);
      await page.waitForTimeout(100);
      samples.push(await page.evaluate(() => ({ mediaTime: document.querySelector('#film').currentTime, label: document.querySelector('#scene-label').textContent, transform: document.querySelector('#scene-label').style.transform, latestFrame: window.__showcase.frames.at(-1) })));
    }
    const comparison = samples.slice(-2); assert.equal(comparison[0].label, comparison[1].label); assert.equal(comparison[0].transform, comparison[1].transform);
    await page.evaluate(()=>{const range=document.querySelector('#film-progress');for(const value of [0,1000,200,800,350]){range.value=value;range.dispatchEvent(new Event('input',{bubbles:true}));}});
    await page.waitForFunction(()=>!document.querySelector('#film').seeking&&Math.abs(document.querySelector('#film').currentTime-1.4)<.06);
    const rapidLatest=await page.evaluate(()=>({time:document.querySelector('#film').currentTime,snapshot:window.__showcase.controller.snapshot()}));
    const scrollSamples=[];
    for(const target of [.1,.8,.3,.95,.5]){
      await page.evaluate(progress=>{const wrap=document.querySelector('.film-wrap'),top=scrollY+wrap.getBoundingClientRect().top;document.documentElement.style.scrollBehavior='auto';scrollTo(0,top-innerHeight*.7+progress*(innerHeight*.7+wrap.getBoundingClientRect().height));},target);
      await page.waitForFunction(progress=>Math.abs(window.__showcase.controller.snapshot().desiredProgress-progress)<.03&&!document.querySelector('#film').seeking&&Math.abs(document.querySelector('#film').currentTime-progress*4)<.12,target);
      scrollSamples.push(await page.evaluate(()=>({time:document.querySelector('#film').currentTime,frame:window.__showcase.frames.at(-1),label:document.querySelector('#scene-label').textContent})));
    }
    await capture('cinematic-retried-frame', '.story');
    const telemetry = await page.evaluate(() => ({ frames: window.__showcase.frames, states: window.__showcase.states }));
    assert(telemetry.frames.length > 0, 'Must observe actual browser frame metadata or declared fallback');
    await writeFile(path.join(output, 'cinematic-telemetry.json'), JSON.stringify({ samples, rapidLatest, scrollSamples, ...telemetry }, null, 2));
    await page.locator('#motion-toggle').click(); assert(await page.locator('#poster').isVisible());
    await page.locator('#motion-toggle').click(); await page.waitForFunction(() => window.__showcase.controller.snapshot().mode === 'active');
    await page.evaluate(() => window.__showcase.dispose()); assert(await page.evaluate(() => window.__showcase.controller.snapshot().disposed));
    return { samples, rapidLatest, scrollSamples, frameSources: [...new Set(telemetry.frames.map(frame => frame.source))], lifecycle: 'disposed' };
  });
  await record('cinematic-file-failure-retry', async () => {
    const url = await start('cinematic', 390); await page.goto(url); await waitReady('cinematic');
    await page.evaluate(() => { const original = URL.createObjectURL; let once = true; URL.createObjectURL = blob => { if (once) { once = false; throw Error('Test local file failure'); } return original(blob); }; });
    await page.locator('#project').fill('İstanbul çalışma dosyası'); await page.locator('#request-form button').click();
    await page.waitForSelector('#form-error', { state: 'visible' }); assert(!(await page.locator('#request-form button').isDisabled()));
    assert(await active('#request-form button'),'Local file failure must focus the enabled retry action');
    await capture('cinematic-file-error', '#request'); await page.locator('#request-form button').click();
    await page.waitForSelector('#form-success', { state: 'visible' }); return { retry: 'local file creation succeeded' };
  });
  for (const mode of ['cinematic', 'editorial', 'dashboard']) await record(mode + '-calibration-and-dials', async () => {
    const url = await start(mode, 1440);
    await page.goto(url + '?variant=before'); await waitReady(mode);
    if (mode === 'editorial') await page.locator('[data-category="Söyleşi"]').click();
    await capture(mode + '-calibration-before', mode === 'cinematic' ? '#configure' : mode === 'editorial' ? '#index' : undefined);
    await page.goto(url); await waitReady(mode);
    if (mode === 'editorial') await page.locator('[data-category="Söyleşi"]').click();
    await capture(mode + '-calibration-after', mode === 'cinematic' ? '#configure' : mode === 'editorial' ? '#index' : undefined);
    const densityProperty = mode === 'dashboard' ? ['td', 'paddingTop'] : mode === 'editorial' ? ['.article-card h3', 'fontSize'] : ['.section', 'paddingTop'];
    const values = [];
    for (const density of ['low', 'high']) {
      await page.goto(url + '?density=' + density); await waitReady(mode);
      values.push(await page.locator(densityProperty[0]).first().evaluate((element, property) => getComputedStyle(element)[property], densityProperty[1]));
      await capture(mode + '-density-' + density, mode === 'cinematic' ? '#principle' : mode === 'editorial' ? '#index' : undefined);
    }
    assert.notEqual(values[0], values[1], 'Density must have an observable implementation difference');
    let experimentation;
    if (mode !== 'dashboard') {
      const property = mode === 'cinematic' ? ['.hero-object', 'transform'] : ['.cover-art', 'clipPath']; experimentation = [];
      for (const level of ['low', 'high']) {
        await page.goto(url + '?experimentation=' + level); await waitReady(mode);
        experimentation.push(await page.locator(property[0]).evaluate((element, property) => getComputedStyle(element)[property], property[1]));
        await capture(mode + '-experimentation-' + level, mode === 'cinematic' ? '.hero' : '.cover');
      }
      assert.notEqual(experimentation[0], experimentation[1]);
    }
    if(mode==='cinematic')for(const query of ['motion=low','performance=high']){await page.goto(url+'?'+query);await waitReady(mode);assert.equal(await page.locator('#film').getAttribute('src'),null,'Static dial must avoid the video request');assert(await page.locator('#poster').isVisible());assert(await page.locator('#film-progress').isDisabled());assert(await page.locator('#request-form button').isVisible());await capture('cinematic-'+query.replace('=','-'));}
    return { densityValues: values, experimentationValues: experimentation || 'Not offered for the task-focused dashboard' };
  });
  // Effective 400% reflow width relative to 1280 CSS px, plus text-size stress at 768.
  for (const mode of ['cinematic', 'editorial', 'dashboard']) await record(mode + '-text-reflow', async () => {
    const url = await start(mode, 768); await page.goto(url); await waitReady(mode);
    await page.addStyleTag({ content: 'body{font-size:200%}p,nav a,button,input,label{font-size:1em!important;line-height:1.5!important}' });
    await capture(mode + '-200-percent-text');
    return { limitation: 'CSS text enlargement and 320px viewport reflow; not browser chrome zoom or an assistive-technology test' };
  });
} finally {
  if (context) await context.close(); await browser.close(); await new Promise(resolve => server.close(resolve));
  const inventory = JSON.parse(await readFile(path.join(repo,'examples/showcases/behavior-manifest.json'),'utf8'));
  const requiredCases = inventory.projects.flatMap(project => [...inventory.widths.flatMap(width=>[project.id+'-'+width+'-journey',project.id+'-'+width+'-reduced']),...inventory.nojs_widths.map(width=>project.id+'-'+width+'-nojs')]).concat(inventory.cross_checks);
  const missingCases=requiredCases.filter(name=>!report.cases.some(test=>test.name===name));
  const missingStates=inventory.projects.flatMap(project=>inventory.widths.flatMap(width=>{const test=report.cases.find(test=>test.name===project.id+'-'+width+'-journey');return project.required_states.filter(state=>!test?.stateCoverage?.includes(state)).map(state=>project.id+'/'+width+'/'+state);}));
  report.taskCoverage={requiredCases:requiredCases.length,observedCases:requiredCases.length-missingCases.length,missingCases,missingStates,status:missingCases.length||missingStates.length?'INCOMPLETE':'PASS'};
  if(missingCases.length||missingStates.length)report.failures.push('required-task-coverage');
  const sourceMutations=[];
  for (const file of frozenFiles) { const current=createHash('sha256').update(await readFile(path.join(repo,file.path))).digest('hex');report.sourceHashes[file.path]=current;if(current!==file.sha256)sourceMutations.push(file.path); }
  report.sourceMutations=sourceMutations;if(sourceMutations.length)report.failures.push('source-changed-during-run');
  report.finishedAt = new Date().toISOString(); report.summary = { passed: report.cases.filter(test => test.status === 'PASS').length, failed: report.failures.length, captures: report.captures.length };
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ output, ...report.summary }));
}
if (report.failures.length) process.exitCode = 1;

