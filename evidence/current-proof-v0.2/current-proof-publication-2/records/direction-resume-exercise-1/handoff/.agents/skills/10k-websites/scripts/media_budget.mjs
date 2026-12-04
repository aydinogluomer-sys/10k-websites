// Opt-in AXIS reference laboratory. No downloads, remote requests or renderer replacement.
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';

export function assessBudget(metrics,budget) {
  const failures=[],unavailable=[];
  for(const [metric,limit] of Object.entries(budget.limits)) {
    if(!Number.isFinite(limit)||limit<0)throw Error('Budget limits must be finite and nonnegative');
    if(!Number.isFinite(metrics[metric]))unavailable.push(metric);
    else if(metrics[metric]>limit)failures.push({metric,actual:metrics[metric],limit});
  }
  if(!Object.keys(budget.limits).length)throw Error('A nonempty declared budget is required');
  return {status:failures.length?'FAIL':unavailable.length?'INCONCLUSIVE':'PASS',failures,unavailable};
}

const digest=data=>createHash('sha256').update(data).digest('hex');
export function percentile(values,quantile) {
  if(!values.length||values.some(v=>!Number.isFinite(v)))return null;
  return [...values].sort((a,b)=>a-b)[Math.ceil(quantile*values.length)-1];
}

async function main() {
  const options={};
  for(let i=2;i<process.argv.length;i+=2) {
    if(!['--out','--playwright','--browser','--budget'].includes(process.argv[i])||!process.argv[i+1])throw Error('Use --out NEW_DIRECTORY --playwright EXISTING_PACKAGE --browser EXISTING_EXECUTABLE --budget DECLARED_JSON');
    options[process.argv[i].slice(2)]=process.argv[i+1];
  }
  if(!options.out||!options.playwright||!options.browser||!options.budget)throw Error('All four options are required');
  const repo=path.resolve(fileURLToPath(new URL('../',import.meta.url))),out=path.resolve(options.out);
  const relative=path.relative(repo,out);
  if(!relative||!(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)))throw Error('Output must be outside the source tree');
  const budgetBytes=await readFile(options.budget),budget=JSON.parse(budgetBytes);
  if(budget.schema_version!==1||budget.project!=='AXIS reference' || !budget.limits || !Array.isArray(budget.progressSamples) || budget.progressSamples.length<12 || budget.progressSamples.length>60 || budget.progressSamples.some(v=>!Number.isFinite(v)||v<=0||v>=1))throw Error('Explicit bounded AXIS budget and 12–60 progress samples required');
  assessBudget({},budget);
  await mkdir(out); // Exclusive attempt, including failed attempts.
  await writeFile(path.join(out,'declared-budget.json'),budgetBytes,{flag:'wx'});
  const inputPaths=['scripts/media_budget.mjs','assets/runtime/scroll-video.mjs',...['index.html','style.css','app.mjs','rotor.svg','rotor.mp4'].map(name=>'examples/showcases/cinematic/'+name)];
  const inputs=[];
  for(const relativePath of inputPaths) {
    const data=await readFile(path.join(repo,relativePath));
    await mkdir(path.dirname(path.join(out,'source-snapshot',relativePath)),{recursive:true});
    await writeFile(path.join(out,'source-snapshot',relativePath),data,{flag:'wx'});
    inputs.push({path:relativePath,sha256:digest(data),bytes:data.length});
  }
  const report={schema_version:1,status:'INCONCLUSIVE',startedAt:new Date().toISOString(),budget_sha256:digest(budgetBytes),inputs,timing:'Inputs and declared budget copied before browser launch',environment:{node:process.version,platform:process.platform,osRelease:os.release(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,totalMemoryBytes:os.totalmem(),viewport:{width:1440,height:900},deviceScaleFactor:1,physicalDevice:false},samples:[],checks:[],limitations:['Desktop headless Chromium laboratory on this host; not Safari, Android, field performance or physical-device proof','Request-to-presented includes scheduling, seeking, decoding and compositor callback; not isolated decoder or photon timing','Long-task entries cover the measured page interval, not a causal video-only attribution','No decoder/GPU/process memory measurement; decoded RGBA frame bytes are an arithmetic size proxy only']};
  let browser,server;
  const check=(name,pass,details={})=>report.checks.push({name,status:pass?'PASS':'FAIL',...details});
  try {
    const imported=await import(pathToFileURL(path.join(path.resolve(options.playwright),'index.js')).href);
    const {chromium}=imported.default?.chromium?imported.default:imported;
    const allowed=new Set(inputPaths.filter(name=>name!=='scripts/media_budget.mjs'));
    server=createServer(async(req,res)=>{
      try {
        let name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\//,'');
        if(name.endsWith('/'))name+='index.html';
        if(!allowed.has(name)){res.writeHead(404).end();return;}
        const data=await readFile(path.join(repo,name)),type={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.mp4':'video/mp4'}[path.extname(name)];
        const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
        const start=range?Number(range[1]):0,end=range?Math.min(range[2]?Number(range[2]):data.length-1,data.length-1):data.length-1;
        if(start>end){res.writeHead(416).end();return;}
        res.writeHead(range?206:200,{'Content-Type':type,'Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store',...(range?{'Content-Range':`bytes ${start}-${end}/${data.length}`}:{})}).end(data.subarray(start,end+1));
      }catch{res.writeHead(404).end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin=`http://127.0.0.1:${server.address().port}`,url=origin+'/examples/showcases/cinematic/';
    browser=await chromium.launch({headless:true,executablePath:options.browser});report.environment.browser=browser.version();
    const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'no-preference'});
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await context.newPage();const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
    await page.addInitScript(()=>{
      window.__lab={longTasks:[],longTaskSupported:PerformanceObserver.supportedEntryTypes.includes('longtask')};
      if(__lab.longTaskSupported)new PerformanceObserver(list=>__lab.longTasks.push(...list.getEntries().map(({startTime,duration})=>({startTime,duration})))).observe({type:'longtask',buffered:true});
    });
    let release;
    const gate=new Promise(resolve=>release=resolve);
    await page.route('**/rotor.mp4',async route=>{await gate;await route.continue();});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__showcase&&document.querySelector('#poster').complete);
    check('Poster and complete task content work before media response',await page.evaluate(()=>{const p=document.querySelector('#poster');return !p.hidden&&p.naturalWidth>0&&document.querySelector('#hero-title').textContent.length>10&&!!document.querySelector('#request-form button');}));
    await page.screenshot({path:path.join(out,'before-media.png'),fullPage:true});
    const readyPromise=page.evaluate(()=>new Promise(resolve=>{const v=document.querySelector('#film'),start=performance.now();const timer=setTimeout(()=>resolve({status:'TIMEOUT',milliseconds:performance.now()-start}),5000);v.addEventListener('loadeddata',()=>{clearTimeout(timer);resolve({status:'READY',milliseconds:performance.now()-start,width:v.videoWidth,height:v.videoHeight,duration:v.duration});},{once:true});}));
    await page.evaluate(()=>{__lab.measureStart=performance.now();});release();
    report.initialData=await readyPromise;
    if(report.initialData.status!=='READY')throw Error('First decoded data unavailable within fixed five-second bound');
    await page.waitForFunction(()=>__showcase.controller.snapshot().mode==='active');
    for(const progress of budget.progressSamples) {
      const result=await page.evaluate(async progress=>{
        const video=document.querySelector('#film'),input=document.querySelector('#film-progress'),target=4*progress;
        if(typeof video.requestVideoFrameCallback!=='function')return {progress,status:'UNAVAILABLE',reason:'requestVideoFrameCallback unavailable'};
        return new Promise(resolve=>{
          const start=performance.now();let callback,seekedMs=null,done=false;
          const onSeeked=()=>{seekedMs=performance.now()-start;};video.addEventListener('seeked',onSeeked,{once:true});
          const finish=result=>{if(done)return;done=true;clearTimeout(timer);video.removeEventListener('seeked',onSeeked);video.cancelVideoFrameCallback(callback);resolve(result);};
          const timer=setTimeout(()=>finish({progress,target,status:'TIMEOUT',milliseconds:performance.now()-start,seekedMs}),2000);
          const observe=()=>{callback=video.requestVideoFrameCallback((now,metadata)=>{
            if(Math.abs(metadata.mediaTime-target)<=1/12+0.025)finish({progress,target,status:'PRESENTED',requestToPresentedMs:performance.now()-start,seekedMs,mediaTime:metadata.mediaTime,presentedFrames:metadata.presentedFrames,callbackNow:now});
            else observe();
          });};observe();input.value=String(Math.round(progress*1000));input.dispatchEvent(new Event('input',{bubbles:true}));
        });
      },progress);
      report.samples.push(result);
      if(result.status!=='PRESENTED')break; // No invisible retries or timeout multiplication.
    }
    report.pageTelemetry=await page.evaluate(()=>({longTaskSupported:__lab.longTaskSupported,longTasks:__lab.longTasks.filter(e=>e.startTime>=__lab.measureStart),measurementMilliseconds:performance.now()-__lab.measureStart,playback:document.querySelector('#film').getVideoPlaybackQuality?(()=>{const q=document.querySelector('#film').getVideoPlaybackQuality();return {totalVideoFrames:q.totalVideoFrames,droppedVideoFrames:q.droppedVideoFrames,corruptedVideoFrames:q.corruptedVideoFrames};})():null,controller:__showcase.controller.snapshot()}));
    check('All declared forward/reverse/jump samples presented',report.samples.length===budget.progressSamples.length&&report.samples.every(s=>s.status==='PRESENTED'));
    check('No browser runtime errors',pageErrors.length===0,{errors:pageErrors});
    await page.evaluate(()=>__showcase.dispose());check('Controller teardown disposes owner',await page.evaluate(()=>__showcase.controller.snapshot().disposed));
    await context.close();
    for(const mode of ['performance-high','missing-media','reduced-motion']) {
      const c=await browser.newContext({viewport:{width:390,height:844},reducedMotion:mode==='reduced-motion'?'reduce':'no-preference'});
      let mediaRequests=0;await c.route('**/*',route=>{if(new URL(route.request().url()).origin!==origin)return route.abort();if(route.request().url().includes('rotor.mp4')){mediaRequests++;if(mode==='missing-media')return route.abort();}return route.continue();});
      const p=await c.newPage();await p.goto(url+(mode==='performance-high'?'?performance=high':''));await p.waitForFunction(()=>!!window.__showcase&&document.querySelector('#poster').complete);
      if(mode==='missing-media')await p.waitForFunction(()=>__showcase.controller.snapshot().failed);
      const staticUsable=await p.evaluate(()=>{const p=document.querySelector('#poster');return !p.hidden&&p.naturalWidth>0&&document.querySelector('#film').hidden;});
      await p.locator('#project').fill('Budget fallback lab');await p.locator('#request-form button').click();await p.waitForFunction(()=>!document.querySelector('#form-success').hidden);
      check(mode+' static task completes',staticUsable&&await p.locator('#download-file').isVisible(),{mediaRequests});
      if(mode!=='missing-media')check(mode+' avoids video fetch',mediaRequests===0);
      await p.screenshot({path:path.join(out,mode+'.png'),fullPage:true});await c.close();
    }
    const presented=report.samples.filter(s=>s.status==='PRESENTED').map(s=>s.requestToPresentedMs),long=report.pageTelemetry.longTasks;
    report.metrics={mediaBytes:inputs.find(i=>i.path.endsWith('rotor.mp4')).bytes,firstDecodedDataMs:report.initialData.milliseconds,seekPresentedP95Ms:percentile(presented,.95),seekPresentedMaxMs:presented.length?Math.max(...presented):null,longTaskMaxMs:report.pageTelemetry.longTaskSupported?Math.max(0,...long.map(t=>t.duration)):null,longTaskTotalMs:report.pageTelemetry.longTaskSupported?long.reduce((sum,t)=>sum+t.duration,0):null,decodedRgbaFrameBytes:report.initialData.width*report.initialData.height*4};
    report.budgetAssessment=assessBudget(report.metrics,budget);
    report.status=report.checks.some(c=>c.status==='FAIL')?'FAIL':report.budgetAssessment.status;
    report.rendererDecision=report.status==='PASS'?'Keep existing video for this measured desktop lab scope':'Rich video is not accepted for this lab budget; use the tested performance=high static route until investigated';
  }catch(error){report.status='FAIL';report.error=error.stack;}
  finally {
    if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
    report.sourceMutations=[];for(const input of inputs)if(digest(await readFile(path.join(repo,input.path)))!==input.sha256)report.sourceMutations.push(input.path);
    if(report.sourceMutations.length)report.status='FAIL';report.finishedAt=new Date().toISOString();
    await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({status:report.status,out,samples:report.samples.length,metrics:report.metrics}));
  }
  process.exitCode=report.status==='PASS'?0:report.status==='INCONCLUSIVE'?2:1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
