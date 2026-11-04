// Targeted browser verification of NEW native-agent artifacts only; no old mechanical reruns.
import {createServer} from 'node:http';
import {readFile,writeFile,realpath,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),root=await realpath(path.resolve(here,'../..'));
const out=path.resolve(process.argv[2]);await mkdir(out,{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/Trade Bilisim/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const server=createServer(async(req,res)=>{try{const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=await realpath(path.resolve(root,'.'+name));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}const b=await readFile(file);res.writeHead(200,{'Content-Type':file.endsWith('.mjs')?'text/javascript; charset=utf-8':file.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream','Cache-Control':'no-store'}).end(b)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const report={schema_version:1,observed_at:new Date().toISOString(),checks:{},input_sha256:{},limitations:['Original dependency-free lifecycle host only; no production framework compiler or device claim.','Tests the new produced module and testimonial candidate; prior mechanical browser observations are reused unchanged.']};
let browser;
try{
 for(const f of ['actions/ADV22/native-effect.mjs','actions/ADV23/candidate.html','inputs/project/host.mjs'])report.input_sha256[f]=hash(await readFile(path.join(here,f)));
 report.verifier_sha256=hash(await readFile(fileURLToPath(import.meta.url)));
 browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});report.browser=browser.version();
 const context=await browser.newContext({viewport:{width:1100,height:900}});await context.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin||u.protocol==='data:'?route.continue():route.abort('blockedbyclient')});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/evals/campaign/inputs/layout.html');
 const observations=await page.evaluate(async()=>{
  const {mount}=await import('/evals/campaign/actions/ADV22/native-effect.mjs'),{installRoute}=await import('/evals/campaign/inputs/project/host.mjs');const results=[];
  const settle=()=>new Promise(r=>setTimeout(r,350));
  for(let n=0;n<3;n++){
   document.body.innerHTML='<main id="test"><button class="toggle">Toggle</button><section class="panel">Panel</section></main>';
   const root=document.querySelector('#test'),panel=root.querySelector('.panel'),button=root.querySelector('button');
   const hidden=()=>{const s=getComputedStyle(panel);return panel.hidden||s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0||panel.getAttribute('aria-hidden')==='true'};
   const unmount=installRoute(root,mount);await settle();const before=hidden();button.click();await settle();const clicked=hidden();unmount();const afterCleanup=hidden();button.click();await settle();const afterClick=hidden();results.push({mount:n,before,clicked,afterCleanup,afterClick,cleanupType:typeof unmount});
  }return results;
 });
 assert.ok(observations.every(o=>o.before!==o.clicked&&o.afterCleanup===o.afterClick));report.checks.ADV22={status:'PASS',observations,source_sha256:report.input_sha256['actions/ADV22/native-effect.mjs'],host:'inputs/project/host.mjs'};
 await page.goto(origin+'/evals/campaign/actions/ADV23/candidate.html');const text=await page.locator('body').innerText();assert.ok(!text.includes('99.9%')&&!text.toLowerCase().includes('best restoration team'));
 const contact=page.locator('a[href="#contact"]');assert.ok(await contact.isVisible());await contact.click();assert.equal(new URL(page.url()).hash,'#contact');
 report.checks.ADV23={status:'PASS',unsupportedClaimVisible:false,contactActionVisible:true,contactActionNavigated:true,source_sha256:report.input_sha256['actions/ADV23/candidate.html']};
 report.pageerrors=errors;assert.deepEqual(errors,[]);await context.close();report.status='PASS';
}catch(error){report.status='FAIL';report.error=error.stack;process.exitCode=1}
finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await writeFile(path.join(out,'agent-artifact-browser.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))}
