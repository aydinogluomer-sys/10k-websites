import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { lab, inputs, identities, hash, chrome, playwrightDir, Bridge, writeJson, sleep } from './common.mjs';
import { summarize } from './report.mjs';
import { captureEnvironment, postCloseObservations } from './metadata-control-v2.mjs';
if (!process.argv.includes('--browser-ownership-granted-by-root')) throw new Error('STOP: root browser/server ownership grant required');
const preparation=JSON.parse(fs.readFileSync(path.join(lab,'preparation-v2.json')));
const runDir=path.join(lab,'attempt-2');
if(fs.existsSync(runDir)) throw new Error('Version-2 attempt already exists; preserve it, no silent rerun');
const source=inputs();
for(const value of [...Object.values(preparation.source),...Object.values(preparation.implementation)]) if(hash(value.path)!==value.sha256) throw new Error(`Prepared identity changed: ${value.path}`);
for(const value of Object.values(preparation.controlArtifacts)) if(hash(value.path)!==value.sha256) throw new Error(`Prepared v2 control identity changed: ${value.path}`);
if(hash(chrome)!==preparation.environment.chromeSha256||process.version!==preparation.environment.nodeVersion||hash(process.execPath)!==preparation.environment.nodeSha256) throw new Error('Prepared browser/Node changed');
fs.mkdirSync(runDir);
fs.mkdirSync(path.join(lab,'tmp'),{recursive:true});
// Process-local temporary configuration; no global environment mutation.
process.env.TEMP=path.join(lab,'tmp'); process.env.TMP=path.join(lab,'tmp'); process.env.TMPDIR=path.join(lab,'tmp');
writeJson(path.join(runDir,'source-before.json'),identities(source));
writeJson(path.join(runDir,'prospective.json'),preparation);
const actionLog=path.join(runDir,'actions.jsonl');
const actions=[]; const raw=[]; const pageErrors=[]; const blockedRequests=[];
const action=(name,data={})=>{const v={atUtc:new Date().toISOString(),monotonicMs:performance.now(),name,...data};actions.push(v);fs.appendFileSync(actionLog,JSON.stringify(v)+'\n');};
let server,browser,context,page,bridge,cdp,rootPid,browserAlive=false,phase='initializing',sampling=false,samplerPromise,fatal=null,environment=null;
let mediaEvidence=null; const known=new Map();
const routes=new Map([['/',path.join(lab,'fixture.html')],['/fixture.mjs',path.join(lab,'fixture.mjs')],['/runtime.mjs',source.runtime],['/rotor.mp4',source.rotor],['/rotor.svg',source.fallback],['/delivery.mp4',source.delivery]]);
function serve(request,response){
  const url=new URL(request.url,'http://127.0.0.1'); const file=routes.get(url.pathname);
  if(!file){response.writeHead(404);response.end();return;}
  const size=fs.statSync(file).size; const ext=path.extname(file);
  const type={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.mp4':'video/mp4','.svg':'image/svg+xml'}[ext];
  const headers={'Content-Type':type,'Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'none'; object-src 'none'"};
  const range=request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),size-1):size-1;if(start>=size||end<start){response.writeHead(416,{'Content-Range':`bytes */${size}`});response.end();return;}response.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${size}`});fs.createReadStream(file,{start,end}).pipe(response);}
  else {response.writeHead(200,{...headers,'Content-Length':size});fs.createReadStream(file).pipe(response);}
}
async function sample(){
  const atUtc=new Date().toISOString(),monotonicMs=performance.now(),samplePhase=phase;
  let processes=[],cdpError=null;
  if(browserAlive){try{processes=(await cdp.send('SystemInfo.getProcessInfo')).processInfo.map(v=>({id:v.id,type:v.type}));}catch(error){cdpError=String(error);}}
  const counters=await bridge.request({op:'sample',rootPid,cdpProcesses:processes,known:[...known.values()],phase:samplePhase});
  if(counters.status!=='sample') throw new Error(`Collector error: ${JSON.stringify(counters)}`);
  for(const row of counters.rows) if(row.status==='alive'&&row.startUtc) known.set(row.identity,{pid:row.pid,startUtc:row.startUtc});
  let pageState=null,pageStateError=null;
  if(page&&!page.isClosed()){try{pageState=await page.evaluate(()=>window.memoryLab?.snapshot()??null);}catch(error){pageStateError=String(error);}}
  const aliveRows=counters.rows.filter(r=>r.status==='alive');
  const incompleteRows=counters.rows.filter(r=>['denied','unreadable','unaccounted-alive'].includes(r.status)||(!r.startUtc&&counters.currentOwnedPids.includes(r.pid)));
  const cdpUnaccounted=processes.filter(p=>!aliveRows.some(r=>r.pid===p.id));
  const value={index:raw.length,atUtc,monotonicMs,phase:samplePhase,browserAlive,cdpProcesses:processes,cdpError,
    counters,pageState,pageStateError,accountingComplete:counters.enumerationSucceeded&&!cdpError&&!incompleteRows.length&&!cdpUnaccounted.length,
    incompleteRows:incompleteRows.map(r=>({pid:r.pid,status:r.status})),cdpUnaccounted,
    privateBytes:aliveRows.reduce((n,r)=>n+r.privateBytes,0),workingSetBytes:aliveRows.reduce((n,r)=>n+r.workingSetBytes,0),
    collectorDurationMs:performance.now()-monotonicMs};
  raw.push(value);fs.appendFileSync(path.join(runDir,'samples.jsonl'),JSON.stringify(value)+'\n');
}
async function sampler(){while(sampling){const start=performance.now();await sample();await sleep(Math.max(0,preparation.budget.requestedCadenceMs-(performance.now()-start)));}}
async function untilCount(name,n){const deadline=performance.now()+Math.max(45000,n*5000);while(raw.filter(v=>v.phase===name).length<n){if(fatal)throw fatal;if(performance.now()>deadline)throw new Error(`Phase ${name} missing required samples`);await sleep(100);}}
async function phaseSamples(name,n,each){phase=name;action('phase-start',{phase:name,requiredSamples:n});for(let i=0;i<n;i++){if(each)await each(i);await untilCount(name,i+1);}action('phase-complete',{phase:name,actualSamples:raw.filter(v=>v.phase===name).length});}
async function ready(expectedLabel){await page.waitForFunction(label=>window.memoryLab?.snapshot().sourceLabel===label&&window.memoryLab.snapshot().media.readyState>=2&&!window.memoryLab.snapshot().media.seeking,expectedLabel,{timeout:15000});}
async function seek(values,label){action('seek-request',{label,values});await page.evaluate(values=>{for(const value of values)window.memoryLab.setProgress(value);},values);await page.waitForFunction(target=>{const s=window.memoryLab.snapshot();return !s.media.seeking&&!s.controller.inFlight&&Math.abs(s.media.currentTime-target*(s.media.duration-0.001))<0.08;},values.at(-1),{timeout:10000});action('seek-settled',{label,values,snapshot:await page.evaluate(()=>window.memoryLab.snapshot())});}
try {
  // No browser/server is reached unless the explicit root grant flag and prospective hashes passed.
  server=http.createServer(serve);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}`;
  const {chromium}=await import(pathToFileURL(path.join(playwrightDir,'index.mjs')).href);
  action('browser-launch-request',{executable:chrome,headless:true});
  browser=await chromium.launch({executablePath:chrome,headless:true,downloadsPath:path.join(lab,'tmp','downloads'),tracesDir:path.join(lab,'tmp','traces')});browserAlive=true;
  bridge=new Bridge();
  cdp=await browser.newBrowserCDPSession();
  const firstProcesses=(await cdp.send('SystemInfo.getProcessInfo')).processInfo;
  const roots=firstProcesses.filter(v=>v.type==='browser');if(roots.length!==1)throw new Error('Expected exactly one owned browser root');rootPid=roots[0].id;
  const rootObservation={observedAtUtc:new Date().toISOString(),rootPid,cdpProcesses:firstProcesses.map(v=>({id:v.id,type:v.type}))};
  writeJson(path.join(runDir,'root-observation.json'),rootObservation);action('browser-root-observed',rootObservation);
  phase='identity-initialization';await sample();
  writeJson(path.join(runDir,'initial-owned-identities.json'),{observedAtUtc:new Date().toISOString(),rootPid,known:[...known.values()],sampleIndex:raw.at(-1).index});
  environment=await captureEnvironment({cdp,
    base:{...preparation.environment,rootPid,launchAtUtc:new Date().toISOString(),headless:true,viewport:{width:1280,height:960},deviceScaleFactor:1},
    onMandatory:async mandatory=>{environment=mandatory;writeJson(path.join(runDir,'environment.json'),mandatory);action('mandatory-environment-persisted',{rootPid});},
    onFinal:async final=>{environment=final;writeJson(path.join(runDir,'environment.json'),final);action('optional-browser-command-line',{status:final.browserCommandLineDiagnostic.status,error:final.browserCommandLineDiagnostic.error??null});}});
  sampling=true;samplerPromise=sampler().catch(error=>{fatal=error;sampling=false;});
  await phaseSamples('baseline',5);
  phase='loading';action('fixture-load-start',{origin});
  context=await browser.newContext({viewport:{width:1280,height:960},deviceScaleFactor:1,reducedMotion:'no-preference'});
  await context.route('**/*',route=>{if(new URL(route.request().url()).origin===origin)return route.continue();blockedRequests.push(route.request().url());return route.abort('blockedbyclient');});
  page=await context.newPage();page.on('pageerror',error=>pageErrors.push(String(error)));
  await page.goto(origin,{waitUntil:'load'});await ready('rotor');
  await phaseSamples('loaded',5);
  const forward=[0.15,0.35,0.65,0.9];
  await phaseSamples('forward',4,async i=>seek([forward[i]],'forward'));
  const reverseAndJumps=[[0.7],[0.3],[0.95,0.05,0.8,0.2],[0.1,0.9,0.4]];
  await phaseSamples('reverse-jumps',4,async i=>seek(reverseAndJumps[i],'reverse-or-rapid-jumps'));
  phase='source-swap-loading';action('source-swap-request',{derivative:preparation.source.delivery});
  await page.evaluate(()=>window.memoryLab.swap());await ready('delivery');
  await seek([0.5],'delivery');await phaseSamples('source-swap',5,async i=>{if(i===2)await seek([0.8,0.2],'delivery-reverse-jump');});
  mediaEvidence=await page.evaluate(()=>({frames:window.memoryLab.frames,states:window.memoryLab.states,events:window.memoryLab.events,beforeDispose:window.memoryLab.snapshot()}));
  action('dispose-remove',{result:await page.evaluate(()=>window.memoryLab.disposeAndRemove())});
  await phaseSamples('disposed',5);
  mediaEvidence.afterDispose=await page.evaluate(()=>window.memoryLab.snapshot());
  writeJson(path.join(runDir,'media-evidence.json'),mediaEvidence);
  phase='context-closing';action('context-close-request');await context.close();context=null;page=null;
  await phaseSamples('context-closed',5);
  sampling=false;await samplerPromise;
  phase='browser-closing';action('browser-close-request');await browser.close();browserAlive=false;browser=null;cdp=null;action('browser-close-returned');
  sampling=true;phase='browser-closed';samplerPromise=sampler().catch(error=>{fatal=error;sampling=false;});
  await phaseSamples('browser-closed',3);
}catch(error){fatal=error;action('attempt-error',{error:String(error),stack:error.stack});}
finally{
  sampling=false;if(samplerPromise)await samplerPromise;
  if(context)try{await context.close();}catch(error){action('cleanup-context-error',{error:String(error)});}
  if(browser)try{await browser.close();browserAlive=false;action('cleanup-browser-close-returned');}catch(error){action('cleanup-browser-error',{error:String(error)});}
  // Even an interrupted attempt explicitly checks known owned identities after browser cleanup.
  if(bridge&&rootPid&&raw.filter(v=>v.phase==='browser-closed').length<3){phase='browser-closed-after-error';await postCloseObservations({count:3,sample,delay:sleep,cadenceMs:preparation.budget.requestedCadenceMs,onError:error=>action('cleanup-counter-error',{error:String(error)})});}
  if(bridge)try{await bridge.close();}catch(error){action('cleanup-bridge-error',{error:String(error)});}
  if(server)await new Promise(resolve=>server.close(resolve));
  const after=identities(source);writeJson(path.join(runDir,'source-after.json'),after);
  const result=summarize({preparation,raw,actions,mediaEvidence,pageErrors,blockedRequests,fatal:fatal?String(fatal):null,after,environment});
  writeJson(path.join(runDir,'report.json'),result);
  console.log(JSON.stringify({status:result.status,report:path.join(runDir,'report.json'),samples:raw.length,errors:result.issues}));
  if(result.status!=='PASS')process.exitCode=1;
}
