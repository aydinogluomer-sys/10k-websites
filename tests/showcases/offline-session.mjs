// Source-bound replay of the user's manual findings. Same oracles before and after.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';
const repo=fileURLToPath(new URL('../../',import.meta.url)),opts={},args=process.argv.slice(2);
for(let i=0;i<args.length;i+=2)opts[args[i].slice(2)]=args[i+1];
assert(opts.output&&opts.playwright&&opts.chrome,'Existing --playwright, --chrome and external --output required');
const origin=path.resolve(opts.root||repo),output=path.resolve(opts.output),root=path.join(output,'source-snapshot');
for(const inputRoot of new Set([path.resolve(repo),origin])){
 const relativeOutput=path.relative(inputRoot,output);
 assert(relativeOutput&&(relativeOutput==='..'||relativeOutput.startsWith('..'+path.sep)||path.isAbsolute(relativeOutput)),'Evidence must remain outside input source roots');
}
await mkdir(path.dirname(output),{recursive:true});await mkdir(output);
for(const dir of ['examples/showcases','assets/runtime'])await cp(path.join(origin,dir),path.join(root,dir),{recursive:true});
await writeFile(path.join(output,'recorder.mjs'),await readFile(fileURLToPath(import.meta.url)));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex'),files=[];
async function walk(dir){for(const entry of await readdir(path.join(root,dir),{withFileTypes:true})){const file=path.posix.join(dir,entry.name);if(entry.isDirectory())await walk(file);else files.push({path:file,sha256:sha(await readFile(path.join(root,file)))});}}
for(const dir of ['examples/showcases','assets/runtime'])await walk(dir);
await writeFile(path.join(output,'snapshot.json'),JSON.stringify({origin,timing:'Before launch, served frozen copies',files},null,2));
const mod=await import(pathToFileURL(path.join(opts.playwright,'index.mjs')).href),{chromium}=mod.chromium?mod:mod.default;
const server=createServer(async(req,res)=>{try{const uri=new URL(req.url,'http://localhost').pathname;if(uri==='/favicon.ico'){res.writeHead(204).end();return;}let file=path.resolve(root,'.'+decodeURIComponent(uri));assert(file.startsWith(root+path.sep));if(uri.endsWith('/'))file=path.join(file,'index.html');res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+'/examples/showcases/',KEY='field-session-v1';
const browser=await chromium.launch({headless:true,executablePath:opts.chrome,args:['--disable-gpu']});
const report={scope:'FIELD initial/offline catalog lifecycle: restored local rows, truthful partial metrics and retry',browser:browser.version(),zoom:'CSS viewports only; no actual browser zoom, physical mobile device or screen reader',cases:[]};
let context,page,errors=[];
async function fresh(mode,width=390,setup){if(context)await context.close();context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});page=await context.newPage();errors=[];page.on('pageerror',e=>errors.push(e.message));if(setup)await setup(page);await page.goto(base+mode+'/');await ready(mode);}
async function ready(mode){await page.waitForFunction(mode=>window.__showcase&&(mode==='editorial'?document.querySelectorAll('.article-card').length===6:!document.querySelector('#refresh').disabled),mode);}
async function capture(name,selector){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal page overflow');if(selector)await page.locator(selector).screenshot({path:path.join(output,name+'.png'),animations:'disabled'});else await page.screenshot({path:path.join(output,name+'.png'),fullPage:true,animations:'disabled'});}
async function run(name,fn){const row={name,observations:{}};try{await fn(row.observations);assert.deepEqual(errors,[]);row.status='PASS';}catch(e){row.status='FAIL';row.error=e.message;}row.pageErrors=errors;report.cases.push(row);console.log(row.status+' '+name);}
async function create(title,opener='#new-open'){await page.locator(opener).click();await page.waitForSelector('#new-dialog',{state:'visible'});await page.locator('#task-title').fill(title);await page.locator('#new-form button[type=submit]').click();await page.waitForSelector('#new-dialog',{state:'hidden'});return page.locator('#detail-id').textContent();}
async function state(){return page.evaluate(()=>({tasks:window.__showcase.getTasks(),newOpenVisible:Boolean(document.querySelector('#new-open')?.getClientRects().length),newDetailVisible:Boolean(document.querySelector('#new-detail')?.getClientRects().length),storageMessage:document.querySelector('#storage-status')?.textContent||null}));}
async function seed(page,value){await page.addInitScript(({key,value})=>{if(!sessionStorage.getItem('__manual_seeded')){sessionStorage.setItem(key,value);sessionStorage.setItem('__manual_seeded','1');}},{key:KEY,value});}
async function observed(){return page.evaluate(()=>({tasks:window.__showcase.getTasks(),rows:[...document.querySelectorAll('.task-select')].map(button=>({id:button.dataset.id,text:button.textContent})),detail:document.querySelector('#detail-title').textContent,detailNone:!document.querySelector('#detail-none').hidden,detailId:document.querySelector('#detail-id').textContent,metrics:{open:document.querySelector('#open-count').textContent,done:document.querySelector('#done-count').textContent,priority:document.querySelector('#priority-count').textContent,progress:document.querySelector('#progress-value').textContent,labels:[...document.querySelectorAll('.metrics article>span')].map(node=>node.textContent)},notice:document.querySelector('#load-error p').textContent,status:document.querySelector('#queue-status').textContent,emptyMessage:document.querySelector('#empty-message').textContent,errorVisible:!document.querySelector('#load-error').hidden,focus:{tag:document.activeElement.tagName,id:document.activeElement.id}}));}
async function failNext(){await page.route('**/tasks.json',route=>route.fulfill({status:503,body:'{}'}),{times:1});}
async function retry(){await page.locator('#retry').click();await page.waitForFunction(()=>!document.querySelector('#refresh').disabled&&document.querySelector('#load-error').hidden);}
try{
for(const width of [390,1440]){
 await run('offline-f5-restored-local-'+width,async d=>{
  await fresh('dashboard',width);await page.locator('.quick-complete').first().click();const title='F5 ağ hatasında da görünen yerel iş';const first=await create(title);const done=await create('Tamamlanan yerel iş');await page.locator('#complete').click();await failNext();await page.reload();await ready('dashboard');d.offline=await observed();await capture('field-'+width+'-f5-offline');
  await page.locator('[data-filter="completed"]').click();d.completedOffline=await observed();await page.locator('[data-filter="open"]').click();await retry();d.recovered=await observed();const third=await create('Tekrar denemeden sonraki kayıt');d.ids=[first,done,third];d.final=await observed();await capture('field-'+width+'-f5-recovered');
  assert.equal(d.offline.rows.length,1,'Restored open task must be visible before successful catalog fetch');assert.equal(d.offline.rows[0].id,first);assert.equal(d.offline.detail,title);assert.equal(parseInt(d.offline.metrics.open),1);assert.equal(parseInt(d.offline.metrics.done),1,'Partial done count must include only known local records');assert.equal(parseInt(d.offline.metrics.progress),50);assert(d.offline.metrics.labels.every(label=>/yerel/i.test(label)),'Partial metrics must be labeled local');assert(/yerel/i.test(d.offline.notice)&&/bilinmiyor/.test(d.offline.notice),'Notice must disclose unavailable catalog totals');assert.equal(d.completedOffline.rows.length,1);assert.equal(d.completedOffline.rows[0].id,done);assert(d.recovered.tasks.find(task=>task.id==='FD—1042').completed);assert(d.recovered.tasks.find(task=>task.id===done).completed);assert.equal(d.recovered.rows.length,4);assert.equal(d.recovered.detail,title);assert.equal(d.recovered.focus.id,'refresh');assert.equal(new Set(d.ids).size,3);assert.equal(new Set(d.final.tasks.map(task=>task.id)).size,d.final.tasks.length);
 });
 await run('initial-offline-no-cache-'+width,async d=>{
  await fresh('dashboard',width,failNext);d.initial=await observed();await capture('field-'+width+'-no-cache-offline');const title='Katalog yokken oluşturulan yerel iş';const id=await create(title);d.created=await observed();await retry();d.recovered=await observed();await capture('field-'+width+'-no-cache-recovered');
  assert.equal(d.initial.rows.length,0);assert(d.initial.detailNone);assert.equal(d.initial.detailId,'—','Unknown selected catalog ID must not be shown as available');assert.equal(parseInt(d.initial.metrics.open),0);assert.equal(parseInt(d.initial.metrics.done),0);assert.equal(parseInt(d.initial.metrics.progress),0);assert(d.initial.metrics.labels.every(label=>/yerel/i.test(label)));assert(/bilinmiyor/.test(d.initial.notice));assert(!/temizledin/.test(d.initial.emptyMessage),'No catalog is not an all-work-complete state');assert.equal(d.created.rows.length,1);assert.equal(d.created.rows[0].id,id);assert.equal(d.created.detail,title);assert.equal(parseInt(d.created.metrics.open),1);assert.equal(parseInt(d.created.metrics.done),0);assert.equal(d.recovered.rows.length,5);assert.equal(d.recovered.detail,title);assert.equal(new Set(d.recovered.tasks.map(task=>task.id)).size,d.recovered.tasks.length);assert.equal(d.recovered.focus.id,'refresh');
 });
 await run('known-catalog-refresh-error-'+width,async d=>{
  await fresh('dashboard',width);d.before=await observed();await failNext();await page.locator('#refresh').click();await ready('dashboard');d.failed=await observed();await capture('field-'+width+'-known-refresh-error');await retry();d.recovered=await observed();
  assert.equal(d.failed.rows.length,4);assert.equal(parseInt(d.failed.metrics.open),4);assert.equal(parseInt(d.failed.metrics.done),8);assert(!d.failed.metrics.labels.some(label=>/yerel/i.test(label)),'Known in-page catalog remains a complete cached dataset');assert(/yüklenen|görülen/.test(d.failed.notice));assert.equal(d.failed.focus.id,'retry');assert.equal(d.failed.detail,d.before.detail);assert.equal(d.recovered.focus.id,'refresh');assert.equal(new Set(d.recovered.tasks.map(task=>task.id)).size,4);
 });
}
}finally{if(context)await context.close();await browser.close();await new Promise(r=>server.close(r));report.summary={passed:report.cases.filter(r=>r.status==='PASS').length,failed:report.cases.filter(r=>r.status==='FAIL').length};await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary));}
if(report.summary.failed)process.exitCode=1;
