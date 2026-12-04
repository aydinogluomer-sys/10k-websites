#!/usr/bin/env node
/** Actual task coverage is separate from configured browser health. No installs/approvals. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const list = (value, name) => { if (!Array.isArray(value)) throw Error(`${name} must be an array`); return value; };
const unique = (rows, name) => {
  const ids = rows.map(row => row?.id);
  if (ids.some(id => typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(id)) || new Set(ids).size !== ids.length) throw Error(`${name} needs unique safe IDs`);
};
const actions = new Set(['click', 'fill', 'press', 'focus', 'visible', 'hidden', 'focused', 'text', 'attribute', 'count', 'notBodyFocus', 'documentHeight']);
export function validateJourney(contract) {
  if (!contract || contract.schema_version !== 1) throw Error('journey schema_version must be 1');
  for (const name of ['routes', 'locks', 'assets']) { list(contract[name], name); unique(contract[name], name); }
  if (!contract.routes.length) throw Error('At least one required route');
  const pairs = new Set();
  for (const route of contract.routes) {
    if (typeof route.path !== 'string' || !route.path.startsWith('/') || route.path.startsWith('//') || route.path.includes('\\')) throw Error('Routes must be origin-relative paths');
    list(route.states, 'route.states'); unique(route.states, 'states');
    if (!route.states.length) throw Error('Every required route needs observable states');
    for (const state of route.states) {
      pairs.add(`${route.id}/${state.id}`);
      list(state.steps, 'steps'); unique(state.steps, 'steps');
      if (!state.steps.some(step => !['click','fill','press','focus'].includes(step.action))) throw Error('Each state needs an observable assertion');
      for (const step of state.steps) {
        if (!actions.has(step.action)) throw Error(`Unsupported action ${step.action}`);
        if (!['notBodyFocus', 'documentHeight'].includes(step.action) && (typeof step.selector !== 'string' || !step.selector)) throw Error('Step selector required');
        if (['fill','press','text'].includes(step.action) && typeof step.value !== 'string') throw Error('Step string value required');
        if (step.action === 'attribute' && (typeof step.name !== 'string' || typeof step.value !== 'string')) throw Error('Attribute assertion needs name/value');
        if (['count', 'documentHeight'].includes(step.action) && (!Number.isFinite(step.value) || step.value < 0)) throw Error('Count/height assertion requires nonnegative finite value');
      }
    }
  }
  for (const entry of [...contract.locks, ...contract.assets]) {
    if (!pairs.has(`${entry.route}/${entry.state}`) || typeof entry.selector !== 'string' || !entry.selector) throw Error('Lock/asset must bind a required route and state');
  }
  for (const lock of contract.locks) {
    if (!['text','attribute'].includes(lock.kind) || typeof lock.value !== 'string' || (lock.kind === 'attribute' && typeof lock.name !== 'string')) throw Error('Lock needs text or attribute assertion');
  }
  for (const asset of contract.assets) if (!/^[a-f0-9]{64}$/.test(asset.sha256)) throw Error('Asset needs exact SHA256');
  return contract;
}

export function assessCoverage(contract, observations) {
  validateJourney(contract);
  const required = {
    routes: contract.routes.map(route => route.id),
    states: contract.routes.flatMap(route => route.states.map(state => `${route.id}/${state.id}`)),
    locks: contract.locks.map(lock => lock.id), assets: contract.assets.map(asset => asset.id),
  };
  const missing = {}, failed = {}, inconclusive = {};
  for (const [kind, ids] of Object.entries(required)) {
    missing[kind] = ids.filter(id => !Object.hasOwn(observations[kind] || {}, id));
    failed[kind] = ids.filter(id => observations[kind]?.[id]?.status === 'FAIL');
    inconclusive[kind] = ids.filter(id => Object.hasOwn(observations[kind] || {}, id) && !['PASS','FAIL'].includes(observations[kind][id]?.status));
  }
  const any = group => Object.values(group).some(ids => ids.length);
  return { status: any(failed) ? 'FAIL' : any(missing) || any(inconclusive) ? 'INCONCLUSIVE' : 'PASS',
    required, missing, failed, inconclusive,
    meaning: 'Only declared task coverage; not baseline approval, artistic quality or full accessibility conformance' };
}

/** Conservative solid-layer text contrast; images/gradients/blending remain unmeasured. */
export function renderedContrast(elements) {
  const rgba = text => {
    if (typeof text !== 'string') return null;
    const match = text.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
    if (!match) return null;
    const color = match.slice(1,4).map(Number), alpha = match[4] === undefined ? 1 : Number(match[4]);
    return color.every(n => n >= 0 && n <= 255) && alpha >= 0 && alpha <= 1 ? [...color, alpha] : null;
  };
  const over = (front, back) => {
    const alpha = front[3] + back[3] * (1 - front[3]);
    return [...[0,1,2].map(i => alpha ? (front[i] * front[3] + back[i] * back[3] * (1-front[3])) / alpha : 0), alpha];
  };
  const luminance = color => color.slice(0,3).map(c => c/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
  return elements.map(element => {
    const unknown = reason => ({ selector: element.selector, status: 'INCONCLUSIVE', reason });
    if (element.unobserved) return unknown('Required contrast selector has no visible observed element');
    if (element.unsupportedPaint) return unknown(element.unsupportedPaint);
    if (!Array.isArray(element.layers) || !element.layers.length) return unknown('No observed solid background');
    if (element.layers.some(layer => layer.image !== 'none' || Number(layer.opacity) !== 1 || !['normal',''].includes(layer.blend || 'normal') || layer.filter && layer.filter !== 'none' || layer.backdropFilter && layer.backdropFilter !== 'none')) return unknown('Image/gradient/opacity/filter/blending needs pixel or manual review');
    let background = [0,0,0,0];
    for (const layer of [...element.layers].reverse()) {
      const color = rgba(layer.color); if (!color) return unknown('Unsupported computed color');
      background = over(color, background);
    }
    const foreground = rgba(element.textFillColor || element.color);
    if (!foreground || background[3] < .999) return unknown('Unresolved foreground or transparent page canvas');
    const composed = over(foreground, background);
    const a = luminance(composed), b = luminance(background), ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    const large = element.fontSize >= 24 || element.fontSize >= 18.6667 && element.fontWeight >= 700;
    const threshold = large ? 3 : 4.5;
    return { selector: element.selector, status: ratio >= threshold ? 'PASS' : 'FAIL', ratio, threshold, large,
      observed: { foreground: composed, background }, limitation: 'Solid text colors only; not full WCAG assessment' };
  });
}

async function contrastInputs(page, selectors) {
  return page.evaluate(selectors => selectors.flatMap(selector => {
    const elements=[...document.querySelectorAll(selector)].filter(el => el.getClientRects().length);
    if(!elements.length) return [{selector,unobserved:true,layers:[]}];
    return elements.map(el => {
    const style = getComputedStyle(el), layers = [];
    for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) {
      const s = getComputedStyle(ancestor);
      layers.push({ color:s.backgroundColor, image:s.backgroundImage, opacity:s.opacity,
        blend:s.mixBlendMode, filter:s.filter, backdropFilter:s.backdropFilter });
    }
    const unsupportedPaint = el instanceof SVGElement ? 'SVG text fill needs separate painted-text review'
      : parseFloat(style.webkitTextStrokeWidth) > 0 ? 'Stroked text needs separate painted-text review'
      : style.textShadow !== 'none' ? 'Text shadow needs separate painted-text review' : null;
    return { selector, color:style.color, textFillColor:style.webkitTextFillColor || style.color,
      unsupportedPaint, fontSize:parseFloat(style.fontSize), fontWeight:parseInt(style.fontWeight) || 400, layers };
  }); }), selectors);
}

async function execute(page, step, timeout) {
  const locator = step.selector ? page.locator(step.selector) : null;
  if (step.action === 'click') await locator.click();
  else if (step.action === 'fill') await locator.fill(step.value);
  else if (step.action === 'press') await locator.press(step.value);
  else if (step.action === 'focus') await locator.focus();
  else if (['visible','hidden'].includes(step.action)) await locator.waitFor({state:step.action,timeout});
  else {
    await page.waitForFunction(step => {
      const el = step.selector && document.querySelector(step.selector);
      if (step.action === 'notBodyFocus') return document.activeElement !== document.body && document.activeElement !== document.documentElement;
      if (step.action === 'documentHeight') return Math.max(document.body.scrollHeight, document.documentElement.scrollHeight) <= step.value;
      if (step.action === 'count') return document.querySelectorAll(step.selector).length === step.value;
      if (!el) return false;
      if (step.action === 'focused') return document.activeElement === el;
      if (step.action === 'text') return el.textContent.trim() === step.value;
      if (step.action === 'attribute') return el.getAttribute(step.name) === step.value;
      return false;
    }, step, {timeout});
  }
}

export async function runJourney(options) {
  const url = new URL(options.url);
  if (!['http:','https:'].includes(url.protocol) || !['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password) throw Error('Only credential-free loopback project URL');
  const bytes = await fs.readFile(options.contract), contract = validateJourney(JSON.parse(bytes));
  const output = path.resolve(options.out); await fs.mkdir(output, {recursive:false});
  const require = createRequire(import.meta.url);
  const api = options.playwright ? (await import(pathToFileURL(path.join(path.resolve(options.playwright), 'index.js')).href)).default : require('playwright');
  const browser = await api.chromium.launch({headless:true, ...(options.executable ? {executablePath:options.executable} : {})});
  const observations = {routes:{},states:{},locks:{},assets:{}};
  const results = [], timeout = options.timeout || 5000;
  try {
    for (const route of contract.routes) for (const state of route.states) {
      const context = await browser.newContext({viewport:state.viewport || {width:390,height:844}, reducedMotion:state.reducedMotion || 'reduce', hasTouch:Boolean(state.touch), deviceScaleFactor:state.dpr || 1, locale:state.locale || 'tr-TR'});
      const page = await context.newPage(); page.setDefaultTimeout(timeout);
      const assets = new Map(), pending = [], errors = [];
      page.on('pageerror', error => errors.push(String(error.message)));
      page.on('response', response => { if (response.status()===200 && ['image','media'].includes(response.request().resourceType())) pending.push(response.body().then(body=>assets.set(response.url(),digest(body))).catch(()=>{})); });
      await context.route('**/*', incoming => new URL(incoming.request().url()).origin === url.origin ? incoming.continue() : incoming.abort());
      const key = `${route.id}/${state.id}`, observed = {id:key,status:'PASS',steps:[],contrast:[]};
      try {
        const target = new URL(route.path,url); if (target.origin !== url.origin) throw Error('Cross-origin route denied');
        const response = await page.goto(target.href,{waitUntil:'load'});
        if (!response || response.status() >= 400) throw Error('Route did not return successful document');
        observations.routes[route.id] = {status:'PASS',url:target.href};
        for (const step of state.steps) {
          try { await execute(page,step,timeout); observed.steps.push({id:step.id,status:'PASS'}); }
          catch(error) { observed.steps.push({id:step.id,status:'FAIL',error:String(error.message).split('\n')[0]}); throw error; }
        }
        for (const lock of contract.locks.filter(lock=>lock.route===route.id && lock.state===state.id)) {
          const actual = lock.kind==='text' ? (await page.locator(lock.selector).textContent()).trim() : await page.locator(lock.selector).getAttribute(lock.name);
          observations.locks[lock.id] = {status:actual===lock.value?'PASS':'FAIL',actual,expected:lock.value};
        }
        await Promise.allSettled(pending);
        for (const asset of contract.assets.filter(asset=>asset.route===route.id && asset.state===state.id)) {
          const element = await page.locator(asset.selector).evaluate(el=>({src:el.currentSrc||el.src,decoded:el instanceof HTMLImageElement ? el.complete&&el.naturalWidth>0 : el.readyState>=2}));
          const hash = assets.get(element.src);
          observations.assets[asset.id] = {status:!hash?'INCONCLUSIVE':hash===asset.sha256&&element.decoded?'PASS':'FAIL',sha256:hash||null,decoded:element.decoded};
        }
        observed.contrast = renderedContrast(await contrastInputs(page,state.contrast || []));
        if (observed.contrast.some(result=>result.status==='FAIL')) observed.status='FAIL';
        else if (observed.contrast.some(result=>result.status==='INCONCLUSIVE')) observed.status='INCONCLUSIVE';
        if (errors.length) throw Error(errors.join('; '));
      } catch (error) { observed.status='FAIL'; observed.error=String(error.message).split('\n')[0]; }
      finally {
        const screenshot = key.replaceAll('/','-')+'.png';
        await page.screenshot({path:path.join(output,screenshot),fullPage:true});
        observed.screenshot={path:screenshot,sha256:digest(await fs.readFile(path.join(output,screenshot)))};
        observed.focus=await page.evaluate(()=>({tag:document.activeElement?.tagName,id:document.activeElement?.id}));
        observations.states[key]={status:observed.status}; results.push(observed); await context.close();
      }
    }
  } finally { await browser.close(); }
  const coverage = assessCoverage(contract,observations);
  const report = {schema_version:1,status:coverage.status,kind:'task-coverage',contract_sha256:digest(bytes),
    verifier_sha256:digest(await fs.readFile(fileURLToPath(import.meta.url))),observations,coverage,results,
    limitations:['Configured Chromium desktop/touch emulation only; not physical iOS/Android or screen-reader proof',
      'Solid computed-layer contrast is partial; INCONCLUSIVE backgrounds require separate review',
      'Viewport resizing does not substitute for manual browser zoom/assistive-technology tasks']};
  await fs.writeFile(path.join(output,'journey-report.json'),JSON.stringify(report,null,2)+'\n');
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const values = {};
  try {
    for(let i=2;i<process.argv.length;i+=2) { const key=process.argv[i]; if(!['--url','--contract','--out','--playwright','--executable'].includes(key)||!process.argv[i+1]) throw Error('Use --url LOOPBACK --contract JSON --out NEW_DIRECTORY [--playwright PACKAGE] [--executable BROWSER]'); values[key.slice(2)]=process.argv[i+1]; }
    if(!values.url||!values.contract||!values.out) throw Error('--url, --contract and --out required');
    const report=await runJourney(values); console.log(JSON.stringify({status:report.status,coverage:report.coverage})); process.exitCode=report.status==='PASS'?0:report.status==='FAIL'?1:2;
  } catch(error) { console.error(JSON.stringify({status:'INCONCLUSIVE',error:String(error.message)})); process.exitCode=2; }
}
