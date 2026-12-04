import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const unit=path.dirname(fileURLToPath(import.meta.url));
const workspace=path.resolve(unit,'../../..');
const repo=path.join(workspace,'work/github-push/10k-websites');
const out=path.join(unit,'phase1-browser-attempt-1');
await fs.mkdir(out);
const sha=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const manifest=JSON.parse(await fs.readFile(path.join(unit,'phase1-source-manifest.json'),'utf8'));
const source={};
for(const item of manifest.files){
 const bytes=await fs.readFile(path.join(unit,item.path));assert.equal(sha(bytes),item.sha256,item.path);
 source[item.path]=item.sha256;const target=path.join(out,'source-snapshot',item.path);
 await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes);
}
const require=createRequire(import.meta.url);
const {chromium}=require('<external-runtime:user-home>/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {startServer}=await import(pathToFileURL(path.join(repo,'evals/repeated-v0.2/scripts/serve.mjs')));
const widths=[320,390,768,1024,1440,1920];
const required=['A','B'].flatMap(v=>[...widths.map(w=>`${v}-${w}-real-task`),`${v}-reduced`,`${v}-no-js`,`${v}-keyboard`]);
const report={scope:'Actual controlled first-slice task and composition observations, not full site, physical device, AT or actual zoom acceptance',startedAt:new Date().toISOString(),node:process.version,source,required,cases:[],captures:[],errors:[],externalRequests:[]};
const {server,origin}=await startServer(unit);let browser;
async function shot(page,name){const filename=name+'.png';await page.screenshot({path:path.join(out,filename),fullPage:true});report.captures.push(filename);}
async function context(options={}){
 const ctx=await browser.newContext({viewport:{width:390,height:900},acceptDownloads:true,...options});
 await ctx.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();report.externalRequests.push(url);return route.abort('blockedbyclient');});
 return ctx;
}
async function task(page,prefix){
 await page.locator('#prepare').click();
 assert.equal(await page.locator('#project-name').getAttribute('aria-invalid'),'true');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'project-name');
 assert.equal(await page.locator('#prepared-panel').isVisible(),false);
 await page.locator('#project-name').fill('Menteşe / İstanbul');
 await page.locator('#project-note').fill('İlk değerlendirme: 6 bağlantı; 1 merkez.');
 await page.locator('input[name=appearance][value=aluminium]').check();
 await page.locator('input[name=finish][value=natural]').check();
 assert.equal(await page.locator('[data-summary-appearance]').innerText(),'Alüminyum');
 assert.equal(await page.locator('[data-summary-finish]').innerText(),'Doğal');
 assert.equal(await page.evaluate(()=>document.activeElement.value),'natural');
 await page.locator('#prepare').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'prepared-title');
 const text=await page.locator('#prepared-content').innerText();
 for(const value of ['Proje: Menteşe / İstanbul','Malzeme görünümü: Alüminyum','Yüzey görünümü: Doğal','Not: İlk değerlendirme: 6 bağlantı; 1 merkez.','6 bağlantı noktası / 1 merkez açıklığı.'])assert.ok(text.includes(value),value);
 const downloaded=page.waitForEvent('download');await page.locator('#download').click();const download=await downloaded;
 assert.equal(download.suggestedFilename(),'dongu-r12-yapilandirma.txt');
 const destination=path.join(out,prefix+'.txt');await download.saveAs(destination);
 const bytes=await fs.readFile(destination);assert.equal(bytes.toString('utf8'),text+'\n'.repeat(text.endsWith('\n')?0:1));
 await shot(page,prefix+'-prepared');
 await page.locator('input[name=finish][value=graphite]').check();
 assert.equal(await page.locator('#prepared-panel').isVisible(),false);
 assert.equal(await page.locator('#download').getAttribute('href'),null);
 assert.ok((await page.locator('#status').innerText()).includes('yeniden'));
 await page.locator('#project-name').fill('   ');await page.locator('#prepare').click();
 assert.equal(await page.locator('#project-name').getAttribute('aria-invalid'),'true');
 await page.locator('#project-name').fill('Boş not / X21');await page.locator('#project-note').fill('');
 await page.locator('#prepare').click();assert.ok((await page.locator('#prepared-content').innerText()).includes('Not: Belirtilmedi'));
 return {downloadSha256:sha(bytes),downloadBytes:bytes.length,focus:'prepared-title',selectionInvalidatesPreparedFile:true,whitespaceValidation:true,emptyNote:true};
}
async function run(id,variant,options,fn){let ctx;try{
 ctx=await context(options);const page=await ctx.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
 await page.goto(`${origin}/proposals/${variant}/index.html`,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
 const observation=await fn(page);assert.deepEqual(pageErrors,[]);report.cases.push({id,status:'PASS',observation});
}catch(error){report.cases.push({id,status:'FAIL',error:String(error),stack:error.stack});}finally{if(ctx)await ctx.close();}}
try{
 browser=await chromium.launch({executablePath:'<external-runtime:chrome>/chrome.exe',headless:true});report.browser=browser.version();
 for(const v of ['A','B']){
  for(const width of widths)await run(`${v}-${width}-real-task`,v,{viewport:{width,height:900}},async page=>{
   assert.ok(await page.locator('img').evaluate(el=>el.complete&&el.naturalWidth>0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
   const geometry=await page.evaluate(()=>Object.fromEntries(['.introduction','.product-stage','.configuration'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return[s,{x:r.x,y:r.y,width:r.width,height:r.height}];})));
   await shot(page,`${v}-${width}-initial`);return {width,geometry,...await task(page,`${v}-${width}`)};
  });
  await run(`${v}-reduced`,v,{reducedMotion:'reduce'},page=>task(page,`${v}-reduced`));
  await run(`${v}-no-js`,v,{javaScriptEnabled:false},async page=>{
   assert.ok(await page.locator('noscript').isVisible());assert.equal(await page.locator('#prepare').isDisabled(),true);
   assert.ok((await page.locator('body').innerText()).includes('Altı')||(await page.locator('body').innerText()).includes('06 bağlantı'));
   assert.ok(await page.locator('img').evaluate(el=>el.complete&&el.naturalWidth>0));await shot(page,`${v}-no-js`);return {staticFactsAndImage:true,preparationUnavailableExplicitly:true};
  });
  await run(`${v}-keyboard`,v,{},async page=>{
   const focus=[];for(let i=0;i<12;i++){await page.keyboard.press('Tab');focus.push(await page.evaluate(()=>{const el=document.activeElement,s=getComputedStyle(el),r=el.getBoundingClientRect();return{tag:el.tagName,id:el.id,name:el.getAttribute('name'),outline:s.outlineStyle,outlineWidth:s.outlineWidth,visible:r.width>0&&r.height>0};}));}
   assert.ok(focus.some(f=>f.id==='project-name'));assert.ok(focus.filter(f=>f.tag!=='BODY').every(f=>f.visible&&f.outline!=='none'&&parseFloat(f.outlineWidth)>0));await shot(page,`${v}-keyboard`);return {focus};
  });
 }
}catch(error){report.fatal=String(error);}finally{
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
 report.sourceMutations=[];for(const[name,value]of Object.entries(source))if(sha(await fs.readFile(path.join(unit,name)))!==value)report.sourceMutations.push(name);
 report.finishedAt=new Date().toISOString();report.missing=required.filter(id=>!report.cases.some(c=>c.id===id));
 report.summary={passed:report.cases.filter(c=>c.status==='PASS').length,failed:report.cases.filter(c=>c.status!=='PASS').length,required:required.length,captures:report.captures.length};
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({summary:report.summary,missing:report.missing,sourceMutations:report.sourceMutations,fatal:report.fatal||null}));
if(report.fatal||report.summary.failed||report.missing.length||report.sourceMutations.length||report.externalRequests.length)process.exitCode=1;
