#!/usr/bin/env node
// Original optional local-browser verifier. No installs, external accounts or baseline approval.
import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const hash = value => createHash('sha256').update(value).digest('hex');
const verifierSourceHash = hash(readFileSync(fileURLToPath(import.meta.url)));
const widths = [320, 390, 768, 1024, 1440, 1920];
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const cleanError = error => String(error?.message || error).split('\n').slice(0, 3).join('\n');

export function parseArgs(argv) {
  const result = {};
  const accepted = new Set(['url', 'out', 'playwright', 'executable', 'recipe', 'timeout']);
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, '');
    if (key === 'help') { result.help = true; continue; }
    if (key === 'allow-external') { result.allowExternal = true; continue; }
    if (!accepted.has(key) || !argv[i].startsWith('--') || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
    result[key] = argv[++i];
  }
  if (result.help) return result;
  if (!result.url || !result.out) throw new Error('--url and --out are required. Use --help.');
  const url = new URL(result.url);
  if (!['http:', 'https:'].includes(url.protocol) || !localHosts.has(url.hostname) || url.username || url.password) throw new Error('--url must be an HTTP(S) loopback address without credentials.');
  result.timeout = Number(result.timeout || 5000);
  if (!Number.isFinite(result.timeout) || result.timeout < 100 || result.timeout > 60000) throw new Error('--timeout must be 100..60000 ms.');
  result.out = path.resolve(result.out);
  return result;
}

async function loadPlaywright(location) {
  const require = createRequire(import.meta.url);
  if (!location) {
    try { return { api: require('playwright'), version: require('playwright/package.json').version }; }
    catch { throw new Error('Playwright is unavailable. Pass --playwright <installed package directory or entrypoint>; this tool never installs packages.'); }
  }
  let modulePath = path.resolve(location);
  if ((await fs.stat(modulePath)).isDirectory()) modulePath = path.join(modulePath, 'index.js');
  const imported = await import(pathToFileURL(modulePath).href);
  const api = imported.default?.chromium ? imported.default : imported;
  if (!api.chromium) throw new Error('--playwright must point to a Playwright/Playwright-core package exposing chromium.');
  let version = 'unknown';
  try { version = JSON.parse(await fs.readFile(path.join(path.dirname(modulePath), 'package.json'), 'utf8')).version; } catch {}
  return { api, version };
}

export function validateRecipe(recipe) {
  if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) throw new Error('Recipe must be an object.');
  const actions = new Set(['click', 'focus', 'press', 'fill', 'visible', 'hidden', 'focused', 'attribute', 'text']);
  if (recipe.steps && !Array.isArray(recipe.steps)) throw new Error('recipe.steps must be an array.');
  const ids = new Set();
  for (const step of recipe.steps || []) {
    if (!step.id || ids.has(step.id) || !actions.has(step.action) || typeof step.selector !== 'string' || !step.selector) throw new Error('Each recipe step needs a unique id, supported action and nonempty selector.');
    ids.add(step.id);
    if (['press', 'fill', 'text'].includes(step.action) && typeof step.value !== 'string') throw new Error(`Step ${step.id} requires a string value.`);
    if (step.action === 'attribute' && (typeof step.name !== 'string' || !Object.hasOwn(step, 'value'))) throw new Error(`Step ${step.id} requires name and value.`);
  }
  if (recipe.tokens && (!Array.isArray(recipe.tokens) || recipe.tokens.some(token => typeof token !== 'string' || !token.startsWith('--')))) throw new Error('recipe.tokens must be CSS custom property names.');
  if (recipe.ready && typeof recipe.ready !== 'string') throw new Error('recipe.ready must be a selector.');
  return recipe;
}

export async function protectApprovedOutput(directory) {
  for (const width of widths) for (const preference of ['normal', 'reduce']) {
    const file = path.join(directory, `${width}-${preference}.json`);
    let source;
    try { source = await fs.readFile(file, 'utf8'); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    let existing;
    try { existing = JSON.parse(source); } catch { throw new Error(`Refusing to overwrite unreadable snapshot: ${file}`); }
    if (['approved', 'deployed'].includes(existing.approval?.status)) throw new Error(`Refusing to overwrite an accepted baseline: ${file}. Choose a candidate output directory.`);
  }
}

async function runSteps(page, recipe, timeout) {
  const results = {}, failures = [];
  for (const step of recipe.steps || []) {
    const locator = page.locator(step.selector);
    try {
      if (step.action === 'click') await locator.click();
      else if (step.action === 'focus') await locator.focus();
      else if (step.action === 'press') await locator.press(step.value);
      else if (step.action === 'fill') await locator.fill(step.value);
      else {
        await page.waitForFunction(({ selector, action, name, value }) => {
          const el = document.querySelector(selector);
          if (!el) return false;
          const style = getComputedStyle(el), rect = el.getBoundingClientRect();
          const visible = style.display !== 'none' && style.visibility !== 'hidden' && !!(rect.width || rect.height);
          if (action === 'visible') return visible;
          if (action === 'hidden') return !visible;
          if (action === 'focused') return document.activeElement === el;
          if (action === 'attribute') return el.getAttribute(name) === value;
          if (action === 'text') return el.textContent.trim() === value;
          return false;
        }, step, { timeout });
      }
      const observed = await locator.evaluate(el => ({ visible: !!(el.getBoundingClientRect().width || el.getBoundingClientRect().height) && getComputedStyle(el).visibility !== 'hidden', focused: document.activeElement === el, text: el.textContent.trim(), expanded: el.getAttribute('aria-expanded') }));
      results[step.id] = { action: step.action, selector: step.selector, status: 'passed', observed };
    } catch (error) {
      results[step.id] = { action: step.action, selector: step.selector, status: 'failed', error: cleanError(error) };
      failures.push({ check: 'interaction', id: step.id, message: cleanError(error) });
      break; // Later assertions rely on this action; do not manufacture cascaded results.
    }
  }
  return { results, failures };
}

async function settledSnapshot(page, recipe, capture, interactionResults, assetHashes, fontResources, partialUrls, pendingHashes) {
  // Freeze only for a repeatable still. This does not exercise or certify temporal motion.
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      const timing = animation.effect?.getComputedTiming();
      try { if (timing?.iterations !== Infinity) animation.finish(); else { animation.pause(); animation.currentTime = 0; } } catch { animation.pause(); }
    }
    scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
  await page.waitForFunction(() => !document.fonts || document.fonts.status === 'loaded');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const data = await page.evaluate(tokens => {
    const unique = (elements, attribute, map) => {
      const seen = new Set();
      for (const el of elements) {
        const key = el.getAttribute(attribute);
        if (!key || seen.has(key)) throw new Error(`Missing or duplicate ${attribute} identity`);
        seen.add(key); map[key] = el;
      }
      return map;
    };
    const copy = unique(document.querySelectorAll('[data-copy]'), 'data-copy', {});
    const geometryElements = unique(document.querySelectorAll('[data-geometry]'), 'data-geometry', {});
    const assetElements = unique(document.querySelectorAll('[data-asset]'), 'data-asset', {});
    const sectionEls = [...document.querySelectorAll('[data-section]')];
    unique(sectionEls, 'data-section', {});
    const root = getComputedStyle(document.documentElement);
    const text = Object.fromEntries(Object.entries(copy).map(([key, el]) => [key, el.textContent.trim()]));
    const geometry = Object.fromEntries(Object.entries(geometryElements).map(([key, el]) => { const r = el.getBoundingClientRect(); return [key, { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }]; }));
    const imageState = image => {
      if(image.complete)return image.naturalWidth>0?'decoded':'decode_error';
      const rect=image.getBoundingClientRect();
      return image.loading==='lazy'&&(rect.top>=innerHeight||rect.bottom<=0)?'deferred_lazy':'loading';
    };
    const assets = Object.fromEntries(Object.entries(assetElements).map(([key, el]) => [key, { src: el.currentSrc || el.src || el.getAttribute('data-src') || '', width: el.naturalWidth || el.videoWidth || 0, height: el.naturalHeight || el.videoHeight || 0, ...(el instanceof HTMLImageElement?{decode_verification:imageState(el)}:{}) }]));
    const fonts = [...document.fonts].map(font => ({ family: font.family, style: font.style, weight: font.weight, status: font.status })).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    // Typography is a design domain. It must not turn a legitimate CSS edit into
    // a capture-environment mismatch before regression authorization is evaluated.
    const typography = Object.fromEntries(Object.entries(copy).map(([key, el]) => {
      const s = getComputedStyle(el);
      return [`type:${key}`, { family:s.fontFamily, size:s.fontSize, weight:s.fontWeight, style:s.fontStyle, line_height:s.lineHeight, letter_spacing:s.letterSpacing }];
    }));
    const brokenImages = [...document.images].filter(image => imageState(image)==='decode_error').map(image => image.currentSrc || image.src);
    const unverifiedImages = [...document.images].filter(image => ['deferred_lazy','loading'].includes(imageState(image))).map(image => ({src:image.currentSrc||image.src,verification:'unverified',reason:imageState(image)}));
    const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth;
    const motion = { evidence_kind: 'static-capture', temporal_verification: 'not_run', captured_animations: document.getAnimations().length, reduced_motion: matchMedia('(prefers-reduced-motion: reduce)').matches };
    return { sections: sectionEls.map(el => el.getAttribute('data-section')), text, geometry, assets, fonts, tokens: {...Object.fromEntries(tokens.map(name => [name, root.getPropertyValue(name).trim()])),...typography}, overflow, brokenImages, unverifiedImages, motion };
  }, recipe.tokens || []);
  // Font requests initiated by the settled state must finish before identity is captured.
  await Promise.allSettled(pendingHashes);
  for (const asset of Object.values(data.assets)) {
    const pendingImage=['deferred_lazy','loading'].includes(asset.decode_verification);
    asset.sha256 = partialUrls.has(asset.src)||pendingImage ? null : assetHashes.get(asset.src) || null;
    asset.identity_verification = partialUrls.has(asset.src) ? 'unverified_partial_response' : pendingImage?'unverified_pending_image':asset.sha256 ? 'complete_200_response' : 'unverified_no_complete_response';
  }
  return {
    snapshot: { schema_version: 1, capture: { ...capture, fonts_hash: hash(JSON.stringify({ faces: data.fonts, resources:[...fontResources].sort(([a],[b])=>a.localeCompare(b)) })) }, approval: { status: 'candidate' }, sections: data.sections, text: data.text, tokens: data.tokens, assets: data.assets, geometry: data.geometry, motion: data.motion, interactions: interactionResults, tolerances: { geometry: 1 } },
    overflow: data.overflow,
    brokenImages: data.brokenImages,
    unverifiedImages: data.unverifiedImages,
    annotationCoverage: { sections: data.sections.length, text: Object.keys(data.text).length, geometry: Object.keys(data.geometry).length, assets: Object.keys(data.assets).length }
  };
}

export async function runBrowserChecks(options) {
  await protectApprovedOutput(options.out);
  const { api, version } = await loadPlaywright(options.playwright);
  const recipeBytes = options.recipe ? await fs.readFile(options.recipe) : null;
  const recipe = validateRecipe(recipeBytes ? JSON.parse(recipeBytes.toString('utf8')) : {});
  await fs.mkdir(options.out, { recursive: true });
  const browser = await api.chromium.launch({ headless: true, ...(options.executable ? { executablePath: path.resolve(options.executable) } : {}) });
  const report = { schema_version: 1, tool: '10k-websites/browser_check', verifier_sha256:verifierSourceHash, recipe_sha256:recipeBytes?hash(recipeBytes):null, node: process.version, playwright: version, browser: browser.version(), url: options.url, created_at: new Date().toISOString(), status: 'passed', cases: [], limitations: ['Static screenshots and interaction recipes do not prove temporal motion, visual artistry, full WCAG conformance or field performance.', 'Only explicitly annotated data-section/data-copy/data-asset/data-geometry surfaces appear in semantic regression snapshots.', 'Font identity covers browser FontFace descriptors and downloaded font bytes; installed system font files are not fingerprinted. Use equivalent OS/font environments for comparisons.', 'Fresh isolated contexts; no production cookies or accounts. Candidate evidence never approves a baseline.'] };
  try {
    for (const width of widths) for (const reduce of [false, true]) {
      const name = `${width}-${reduce ? 'reduce' : 'normal'}`;
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference', locale: 'en-US', timezoneId: 'UTC', colorScheme: 'light', serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(options.timeout);
      const current = { name, viewport: { width, height: 900 }, reduced_motion: reduce, failures: [], console: [], pageerrors: [], requestfailures: [], http_errors: [], blocked_external: [], partial_responses: [], status: 'passed' };
      const assetHashes = new Map(), fontResources = new Map(), partialUrls = new Set(), pendingHashes = [];
      page.on('console', message => { if (['error', 'warning'].includes(message.type())) current.console.push({ type: message.type(), message: message.text() }); });
      page.on('pageerror', error => current.pageerrors.push(cleanError(error)));
      page.on('requestfailed', request => current.requestfailures.push({ url: request.url(), reason: request.failure()?.errorText || 'unknown' }));
      page.on('response', response => {
        if (response.status() >= 400) current.http_errors.push({ url: response.url(), status: response.status() });
        const type=response.request().resourceType(),range=response.headers()['content-range'];
        if(['image','media','font'].includes(type)&&(response.status()===206||range)) {
          partialUrls.add(response.url());
          if(type==='font')fontResources.set(response.url(),'unverified_partial_response');
          const partial={url:response.url(),status:response.status(),content_range:range||null,bytes:null,partial_sha256:null};
          current.partial_responses.push(partial);
          pendingHashes.push(response.body().then(body=>{partial.bytes=body.length;partial.partial_sha256=hash(body);}).catch(()=>{}));
        } else if (['image', 'media', 'font'].includes(type) && response.status()===200) pendingHashes.push(response.body().then(body => {
          const digest=hash(body);assetHashes.set(response.url(),digest);
          if(type==='font'&&!partialUrls.has(response.url()))fontResources.set(response.url(),digest);
        }).catch(() => {}));
      });
      try {
        await context.route('**/*', async route => {
          const url = new URL(route.request().url());
          if (url.origin === new URL(options.url).origin || ['data:', 'blob:'].includes(url.protocol) || options.allowExternal) await route.continue();
          else { current.blocked_external.push(url.href); await route.abort('blockedbyclient'); }
        });
        await page.goto(options.url, { waitUntil: 'load', timeout: options.timeout });
        if (recipe.ready) await page.locator(recipe.ready).waitFor({ state: 'visible' });
        const steps = await runSteps(page, recipe, options.timeout);
        current.failures.push(...steps.failures);
        const capture = { viewport: { width, height: 900 }, dpr: 1, browser: `chromium ${browser.version()}`, state: recipe.state || 'settled', reduced_motion: reduce };
        const captured = await settledSnapshot(page, recipe, capture, steps.results, assetHashes, fontResources, partialUrls, pendingHashes);
        current.annotation_coverage = captured.annotationCoverage;
        current.unverified_images=captured.unverifiedImages;
        current.image_verification=captured.unverifiedImages.length?'partial':'configured_images_settled';
        if (captured.overflow > 1) current.failures.push({ check: 'horizontal_overflow', pixels: captured.overflow });
        for (const image of captured.brokenImages) current.failures.push({ check: 'broken_image', url: image });
        const screenshot = `${name}.png`, snapshot = `${name}.json`;
        await page.screenshot({ path: path.join(options.out, screenshot), fullPage: true, animations: 'disabled', caret: 'hide', timeout:Math.max(options.timeout,30000) });
        await fs.writeFile(path.join(options.out, snapshot), JSON.stringify(captured.snapshot, null, 2));
        current.screenshot = screenshot; current.snapshot = snapshot;
        current.screenshot_sha256=hash(await fs.readFile(path.join(options.out,screenshot)));
        current.snapshot_sha256=hash(await fs.readFile(path.join(options.out,snapshot)));
        current.rendered_dom_sha256=hash(await page.content());
      } catch (error) { current.failures.push({ check: 'execution', message: cleanError(error) }); }
      finally { await context.close(); }
      for (const category of ['pageerrors', 'requestfailures', 'http_errors']) if (current[category].length) current.failures.push({ check: category, count: current[category].length });
      if (current.console.some(entry => entry.type === 'error')) current.failures.push({ check: 'console_error', count: current.console.filter(entry => entry.type === 'error').length });
      current.status = current.failures.length ? 'failed' : 'passed';
      if (current.status === 'failed') report.status = 'failed';
      report.cases.push(current);
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(options.out, 'browser-report.json'), JSON.stringify(report, null, 2));
  return report;
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log('node browser_check.mjs --url http://127.0.0.1:PORT --out DIR [--recipe recipe.json] [--playwright INSTALLED_PACKAGE] [--executable BROWSER] [--timeout 5000] [--allow-external]\nCaptures six widths with/without reduced motion. Isolated local contexts; no installs. Recipe supports click/focus/press/fill/visible/hidden/focused/attribute/text. Add data-section/copy/asset/geometry IDs for semantic regression snapshots.');
    return;
  }
  let report;
  try { report = await runBrowserChecks(options); }
  catch (error) {
    // Do not write into a rejected accepted-baseline directory, even to record failure.
    if (/Refusing to overwrite/.test(cleanError(error))) throw error;
    await fs.mkdir(options.out, { recursive: true });
    await fs.writeFile(path.join(options.out, 'browser-report.json'), JSON.stringify({ schema_version: 1, tool: '10k-websites/browser_check', status: 'unavailable', cases: [], error: cleanError(error), created_at: new Date().toISOString() }, null, 2));
    throw error;
  }
  console.log(JSON.stringify({ status: report.status, cases: report.cases.length, failed_cases: report.cases.filter(item => item.status === 'failed').length, report: path.join(options.out, 'browser-report.json') }));
  if (report.status !== 'passed') process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(cleanError(error)); process.exitCode = 2; });
