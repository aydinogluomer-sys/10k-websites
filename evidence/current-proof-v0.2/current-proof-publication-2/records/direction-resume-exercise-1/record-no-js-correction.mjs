import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const unit=path.dirname(fileURLToPath(import.meta.url));const out=path.join(unit,'phase1-no-js-correction-1');await fs.mkdir(out);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(await fs.readFile(path.join(unit,'phase1-source-manifest.json'),'utf8'));
for(const f of manifest.files)assert.equal(sha(await fs.readFile(path.join(unit,f.path))),f.sha256);
const {startServer}=await import(pathToFileURL(path.resolve(unit,'../../github-push/10k-websites/evals/repeated-v0.2/scripts/serve.mjs')));
const {chromium}=createRequire(import.meta.url)('<external-runtime:user-home>/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {server,origin}=await startServer(unit);let browser;
const report={scope:'Focused correction of case-sensitive visible-fact oracle only; no product source changes or other task rerun',reason:'CSS text-transform uppercase changes Chromium innerText; Turkish case normalization retains the same requirement that6connections/1aperture be visibly stated',recorderSha256:sha(await fs.readFile(fileURLToPath(import.meta.url))),sourceManifestSha256:sha(await fs.readFile(path.join(unit,'phase1-source-manifest.json'))),cases:[]};
try{
 browser=await chromium.launch({executablePath:'<external-runtime:chrome>/chrome.exe',headless:true});report.browser=browser.version();
 for(const variant of ['A','B']){let context;try{
  context=await browser.newContext({viewport:{width:390,height:900},javaScriptEnabled:false});const page=await context.newPage();
  await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort('blockedbyclient'));
  await page.goto(`${origin}/proposals/${variant}/index.html`,{waitUntil:'networkidle'});
  const visibleFacts=await page.locator('.object-label').innerText();
  assert.match(visibleFacts.toLocaleLowerCase('tr'),/0?6\s+bağlantı\s*·\s*0?1\s+merkez/);
  assert.ok(await page.locator('.object-label').isVisible());assert.ok(await page.locator('noscript').isVisible());
  assert.equal(await page.locator('#prepare').isDisabled(),true);assert.ok(await page.locator('img').evaluate(i=>i.complete&&i.naturalWidth>0));
  await page.screenshot({path:path.join(out,variant+'-no-js.png'),fullPage:true});report.cases.push({id:variant+'-no-js',status:'PASS',visibleFacts,disabledAction:true,usableStaticImage:true,explicitScriptRequirement:true});
 }catch(error){report.cases.push({id:variant+'-no-js',status:'FAIL',error:String(error)});}finally{if(context)await context.close();}}
}catch(error){report.fatal=String(error);}finally{
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));report.sourceMutations=[];
 for(const f of manifest.files)if(sha(await fs.readFile(path.join(unit,f.path)))!==f.sha256)report.sourceMutations.push(f.path);
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({passed:report.cases.filter(c=>c.status==='PASS').length,failed:report.cases.filter(c=>c.status==='FAIL').length,fatal:report.fatal||null,sourceMutations:report.sourceMutations}));
if(report.fatal||report.cases.length!==2||report.cases.some(c=>c.status!=='PASS')||report.sourceMutations.length)process.exitCode=1;
