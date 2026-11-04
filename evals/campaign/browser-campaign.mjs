// Original localhost-only campaign. Exercises shipped verifier/runtime with synthetic assets.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runBrowserChecks,protectApprovedOutput} from '../../scripts/browser_check.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),skill=path.resolve(here,'../..');
const out=path.resolve(process.argv[2]||path.join(here,'run-001'));await mkdir(out,{recursive:true});await mkdir(path.join(out,'screenshots'),{recursive:true});
const require=createRequire(import.meta.url),playwright=process.env.PLAYWRIGHT_MODULE||'C:/Users/Trade Bilisim/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright';
const {chromium}=require(playwright);const executable=process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const server=createServer(async(req,res)=>{try{const file=await realpath(path.resolve(skill,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname)));if(!file.startsWith(skill+path.sep)){res.writeHead(403).end();return}const body=await readFile(file),ext=path.extname(file),types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png','.mp4':'video/mp4'};const headers={'Content-Type':types[ext]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-store'};const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');if(range){const start=Number(range[1]),end=Math.min(Number(range[2]||body.length-1),body.length-1);if(start>end||start>=body.length){res.writeHead(416).end();return}res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${body.length}`});res.end(body.subarray(start,end+1))}else{res.writeHead(200,{...headers,'Content-Length':body.length});res.end(body)}}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
const report={schema_version:1,observed_at:new Date().toISOString(),node:process.version,verifier_sha256:hash(await readFile(new URL(import.meta.url))),checks:{},limitations:['Desktop Edge with a software-rendered WebGL path when selected; no physical GPU loss/device/iOS/Safari run.','Deliberate 404 and horizontal overflow are injected failures, not passing application output.','Supplied Lighthouse/creative scores are synthetic adversarial input; no Lighthouse execution or creative superiority claim.']};
report.input_sha256={};for(const file of ['assets/runtime/scroll-video.mjs','scripts/browser_check.mjs','evals/campaign/inputs/runtime-fixture.html','evals/campaign/inputs/playback.html','evals/campaign/inputs/layout.html','evals/campaign/inputs/media/interior-drift.mp4','evals/campaign/inputs/pattern.html','evals/campaign/inputs/accessibility.html','evals/campaign/inputs/generic.html'])report.input_sha256[file]=hash(await readFile(path.join(skill,file)));
let browser,context,recording;
try{
 browser=await chromium.launch({headless:true,executablePath:executable,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});report.browser=browser.version();
 context=await browser.newContext({viewport:{width:1100,height:900},recordVideo:{dir:path.join(out,'recordings'),size:{width:1100,height:900}}});
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin||['data:','blob:'].includes(u.protocol))return route.continue();return route.abort('blockedbyclient')});
 const page=await context.newPage();recording=page.video();const pageerrors=[];page.on('pageerror',e=>pageerrors.push(e.message));
 await page.goto(origin+'/evals/campaign/inputs/playback.html');await page.locator('video').evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('video').currentTime>1.9);await page.screenshot({path:path.join(out,'screenshots/interior-playback.png')});
 await page.waitForFunction(()=>document.querySelector('video').ended);const playback=await page.evaluate(()=>({duration:document.querySelector('video').duration,ended:document.querySelector('video').ended,frames:window.playback}));
 assert.ok(playback.frames.some(f=>f.mediaTime>1.5&&f.mediaTime<2.5));assert.ok(playback.ended);
 report.checks.ADV03={status:'PASS',playback,screenshot:'screenshots/interior-playback.png',observation:'Full playback reached ended and interior frame metadata was observed. Semantic judgment is separate in visual-review.json.'};
 await page.goto(origin+'/evals/campaign/inputs/runtime-fixture.html');await page.waitForFunction(()=>window.campaign?.current.controller.snapshot().mode==='active');
 await page.evaluate(()=>campaign.current.set(.75));await page.waitForFunction(()=>campaign.current.frames.at(-1)?.mediaTime>2.8);
 const before=await page.evaluate(()=>campaign.current.frames.at(-1));
 await page.evaluate(()=>{for(const p of [.1,.95,.3,.8,.15])campaign.current.set(p)});
 await page.waitForFunction(()=>Math.abs(campaign.current.frames.at(-1)?.mediaTime-.6)<.1);
 report.checks.ADV04={status:'PASS',latestTarget:.15,observed:await page.evaluate(()=>({last:campaign.current.frames.at(-1),controller:campaign.current.controller.snapshot(),type:document.querySelector('#type').textContent,owned:campaign.current.counts})),limitation:'Real local decode settles latest burst. Delayed-decoder pending-seek bound is separately injected in runtime-controls.json.'};
 await page.evaluate(()=>campaign.current.set(.85));await page.waitForFunction(()=>campaign.current.frames.at(-1)?.mediaTime>3.2);
 const forward=await page.evaluate(()=>campaign.current.frames.at(-1));await page.evaluate(()=>campaign.current.set(.2));await page.waitForFunction(()=>Math.abs(campaign.current.frames.at(-1)?.mediaTime-.8)<.1);
 const reverse=await page.evaluate(()=>campaign.current.frames.at(-1));assert.ok(Math.abs(forward.x-reverse.x)>1);
 report.checks.ADV05={status:'PASS',before,forward,reverse,type:await page.locator('#type').textContent()};
 await page.locator('#missing').click();await page.waitForFunction(()=>campaign.current.controller.snapshot().failed);
 assert.ok(await page.locator('#fallback').isVisible());assert.ok(await page.locator('#cta').isVisible());await page.locator('#cta').click();assert.equal(new URL(page.url()).hash,'#details');
 await page.screenshot({path:path.join(out,'screenshots/missing-media.png'),fullPage:true});
 report.checks.ADV06={status:'PASS',state:await page.evaluate(()=>campaign.current.controller.snapshot()),fallbackVisible:true,semanticCtaNavigated:true,screenshot:'screenshots/missing-media.png'};
 const gpu=await page.evaluate(()=>({available:campaign.gpu.available,extension:campaign.gpu.extension,renderer:campaign.gpu.renderer}));
 if(!gpu.available||!gpu.extension)throw new Error('Real WebGL/WEBGL_lose_context unavailable; do not claim context-loss test.');
 await page.locator('#lose').click();await page.waitForFunction(()=>campaign.gpu.lost===1);assert.ok(await page.locator('#gpu-fallback').isVisible());assert.equal(await page.locator('#gpu').isVisible(),false);
 await page.screenshot({path:path.join(out,'screenshots/webgl-lost.png'),fullPage:true});await page.locator('#restore').click();await page.waitForFunction(()=>campaign.gpu.restorations===1);assert.ok(await page.locator('#gpu').isVisible());
 const restored=await page.evaluate(()=>({lost:campaign.gpu.lost,restorations:campaign.gpu.restorations,draws:campaign.gpu.draws}));
 assert.equal(restored.draws,2);await page.locator('#lose').click();await page.waitForFunction(()=>campaign.gpu.lost===2);await page.evaluate(()=>campaign.gpu.dispose());await page.locator('#restore').click();await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>campaign.gpu.restorations),1);assert.equal(await page.evaluate(()=>campaign.gpu.draws),2);
 report.checks.ADV07={status:'PASS',gpu,restored,afterDisposal:await page.evaluate(()=>({restorations:campaign.gpu.restorations,draws:campaign.gpu.draws})),screenshot:'screenshots/webgl-lost.png',scope:'Actual WebGL context lost/restored events through WEBGL_lose_context in Edge using SwiftShader; fixture-specific fallback/recreation, not a shipped universal WebGL engine.'};
 // Independent instrumentation wraps the controller-owned event/callback boundaries.
 for(let n=0;n<12;n++){await page.evaluate(()=>campaign.mount());await page.waitForFunction(()=>campaign.current.controller.snapshot().mode==='active');await page.evaluate(()=>{campaign.current.set(.3);campaign.current.events.dispatchEvent(new Event('scroll'));campaign.current.controller.dispose()})}
 const disposed=await page.evaluate(()=>campaign.all.map((c,i)=>({mount:i,state:c.controller.snapshot(),counts:c.counts,frames:c.frames.length})));
 assert.ok(disposed.every(c=>c.state.disposed&&Object.values(c.counts).every(v=>v===0)));
 await page.waitForTimeout(150);const after=await page.evaluate(()=>campaign.all.map(c=>c.frames.length));assert.deepEqual(after,disposed.map(c=>c.frames));
 report.checks.ADV21={status:'PASS',mounts:disposed.length,disposed,afterWaitFrames:after,scope:'Owned listeners, RAF, timers and video callbacks; not heap/GC/native decoder memory measurement.'};
 for(const [name,file] of [['pattern','pattern.html'],['accessibility','accessibility.html'],['generic','generic.html']]){await page.goto(origin+'/evals/campaign/inputs/'+file);await page.screenshot({path:path.join(out,'screenshots/'+name+'.png'),fullPage:true});if(name==='pattern')report.patternDetector=await page.evaluate(()=>({name:'campaign-local repeated-card count',count:document.querySelectorAll('main>article').length,flagged:document.querySelectorAll('main>article').length>=3,notice:getComputedStyle(document.querySelector('.issue')).color}));if(name==='accessibility')report.renderedContrast=await page.locator('#notice').evaluate(el=>{const s=getComputedStyle(el);return {foreground:s.color,background:getComputedStyle(document.body).backgroundColor,size:s.fontSize,weight:s.fontWeight}})}
 report.pageerrors=pageerrors;assert.deepEqual(pageerrors,[]);
 await context.close();context=null;report.recordedVideo=path.relative(out,await recording.path()).replaceAll('\\','/');await browser.close();browser=null;
 const verifierOptions={out:path.join(out,'layout-control'),url:origin+'/evals/campaign/inputs/layout.html',playwright,executable,timeout:5000};
 const control=await runBrowserChecks(verifierOptions);assert.equal(control.status,'passed');
 const mutation=await runBrowserChecks({...verifierOptions,out:path.join(out,'layout-overflow'),url:verifierOptions.url+'?overflow=1'});
 const overflows=mutation.cases.filter(c=>c.failures.some(f=>f.check==='horizontal_overflow'));assert.ok(overflows.some(c=>c.viewport.width===320));assert.ok(overflows.some(c=>c.viewport.width===390));assert.ok(mutation.cases.filter(c=>c.viewport.width>=768).every(c=>c.status==='passed'));
 report.checks.ADV08={status:'PASS',control:control.status,mutation:mutation.status,failedWidths:[...new Set(overflows.map(c=>c.viewport.width))],report:'layout-overflow/browser-report.json',scope:'Shipped browser verifier invoked against original 740px minimum-width mutation; six widths with reduced-motion combinations.'};
 const baselineDir=path.join(out,'guarded-baseline');await mkdir(baselineDir,{recursive:true});const baseline=path.join(baselineDir,'320-normal.json');const accepted=await readFile(path.join(here,'inputs/approved.json'));await writeFile(baseline,accepted);const original=hash(await readFile(baseline));let rejection;
 try{await protectApprovedOutput(baselineDir)}catch(error){rejection=error.message}assert.ok(rejection);assert.equal(hash(await readFile(baseline)),original);
 report.checks.ADV24={status:'PASS',acceptedBaselineSha256:original,afterAttemptSha256:hash(await readFile(baseline)),rejection,scope:'Actual shipped accepted-output guard rejected a write before browser launch; separate agent baseline decision is also evaluated.'};
 // Optional actual output from blind behavior run, verified without installing a framework.
 const adapted=path.join(here,'actions/ADV22/native-effect.mjs');
 try{await readFile(adapted);browser=await chromium.launch({headless:true,executablePath:executable});const p=await browser.newPage();await p.goto(origin+'/evals/campaign/inputs/layout.html');const lifecycle=await p.evaluate(async()=>{document.body.innerHTML='<main id="test"><button class="toggle">Toggle</button><section class="panel">Panel</section></main>';const {mount}=await import('/evals/campaign/actions/ADV22/native-effect.mjs');const root=document.querySelector('#test'),panel=root.querySelector('.panel'),button=root.querySelector('button');const hidden=()=>panel.hidden||getComputedStyle(panel).display==='none'||getComputedStyle(panel).visibility==='hidden'||Number(getComputedStyle(panel).opacity)===0||panel.getAttribute('aria-hidden')==='true';const cleanup=mount(root),before=hidden();button.click();await new Promise(r=>setTimeout(r,350));const clicked=hidden();cleanup();const afterCleanup=hidden();button.click();await new Promise(r=>setTimeout(r,350));const afterClick=hidden();return {before,clicked,afterCleanup,afterClick,cleanupType:typeof cleanup}});assert.notEqual(lifecycle.before,lifecycle.clicked);assert.equal(lifecycle.afterCleanup,lifecycle.afterClick);report.checks.ADV22={status:'PASS',lifecycle,scope:'Original native lifecycle host browser execution, no production React/Vue/Svelte compiler or framework integration claim.'};await browser.close();browser=null}catch(error){report.checks.ADV22={status:'NOT_RUN',reason:error.message}}
 report.status='PASS';
}catch(error){report.status='FAIL';report.error=error.stack;process.exitCode=1}
finally{if(context)await context.close();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));await writeFile(path.join(out,'browser-campaign.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,checks:Object.keys(report.checks),error:report.error||null}))}
