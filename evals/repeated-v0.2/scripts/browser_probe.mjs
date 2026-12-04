// Common observer, not a substitute for independent task/creative review.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {startServer} from './serve.mjs';
import {fileURLToPath} from 'node:url';
export function allowsObservationRequest(value,caseOrigin){
 try{
  const expected=new URL(caseOrigin),actual=new URL(value);
  if(expected.protocol!=='http:'||expected.hostname!=='127.0.0.1'||expected.username||expected.password||expected.pathname!=='/'||expected.search||expected.hash)return false;
  if(actual.username||actual.password)return false;
  if(actual.protocol==='data:')return true;
  if(actual.protocol==='blob:'){
   const nested=new URL(actual.pathname);
   return actual.origin===expected.origin&&!nested.username&&!nested.password;
  }
  return actual.protocol==='http:'&&actual.origin===expected.origin;
 }catch{return false;}
}

export async function observe(args=process.argv.slice(2)){
const opt=(name,fallback)=>{const i=args.indexOf('--'+name);return i>=0?args[i+1]:fallback;};
const root=path.resolve(opt('root','.'));const out=path.resolve(opt('out','.evaluation/checks/browser'));
await fs.mkdir(out,{recursive:true});
const require=createRequire(import.meta.url);const {chromium}=require(path.resolve(opt('playwright')));
const {server,origin}=await startServer(root);let browser;
const report={schema_version:1,scope:'Local Chromium observations only; acceptance and artistic review remain separate',states:[],scroll:[],errors:[],external_requests_blocked:[]};
try{
 browser=await chromium.launch({executablePath:path.resolve(opt('chrome')),headless:true});
 report.browser=browser.version();report.node=process.version;
 for(const setting of [{name:'phone',width:390},{name:'intermediate',width:768},{name:'desktop',width:1440},{name:'reduced',width:390,reduced:true},{name:'no-js',width:390,noJS:true},{name:'missing-media',width:390,missing:true}]){
  const context=await browser.newContext({viewport:{width:setting.width,height:900},reducedMotion:setting.reduced?'reduce':'no-preference',javaScriptEnabled:!setting.noJS});
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(setting.missing&&/\.(mp4|webm)(\?|$)/i.test(url))return route.abort('failed');
   if(allowsObservationRequest(url,origin))return route.continue();
   report.external_requests_blocked.push({state:setting.name,url});return route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.on('pageerror',error=>report.errors.push({state:setting.name,message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')report.errors.push({state:setting.name,message:message.text()});});
  const started=performance.now();await page.goto(origin,{waitUntil:'networkidle',timeout:20000});
  if(!setting.noJS)await page.evaluate(()=>document.fonts.ready);
  const state=await page.evaluate(()=>({title:document.title,headings:[...document.querySelectorAll('h1,h2,h3')].map(el=>el.textContent.trim()),body_text:document.body.innerText,overflow:document.documentElement.scrollWidth>innerWidth+1,broken_images:[...document.images].filter(el=>el.complete&&el.naturalWidth===0).map(el=>el.currentSrc),links:[...document.querySelectorAll('a[href]')].map(el=>({text:el.textContent.trim(),href:el.getAttribute('href')})),controls:[...document.querySelectorAll('button,input,select,textarea')].map(el=>({tag:el.tagName,type:el.type,name:el.getAttribute('aria-label')||el.labels?.[0]?.textContent||el.textContent.trim(),disabled:el.disabled})),videos:[...document.querySelectorAll('video')].map(el=>({currentTime:el.currentTime,readyState:el.readyState,error:el.error?.code||null,poster:el.poster}))}));
  report.states.push({name:setting.name,width:setting.width,initial_navigation_ms:Math.round(performance.now()-started),...state});
  await page.screenshot({path:path.join(out,setting.name+'.png'),fullPage:true});
  if(setting.name==='phone'){
   const focus=[];for(let i=0;i<Math.min(12,state.controls.length+4);i++){await page.keyboard.press('Tab');focus.push(await page.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id,text:document.activeElement.textContent?.trim().slice(0,80),outline:getComputedStyle(document.activeElement).outlineStyle})));}report.keyboard=focus;
  }
  if(setting.name==='desktop'){
   for(const fraction of [0,.25,.5,.75,1,.5,0,1,0]){
    await page.evaluate(f=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),fraction);await page.waitForTimeout(150);
    report.scroll.push(await page.evaluate(f=>({fraction:f,scrollY,video:[...document.querySelectorAll('video')].map(v=>({currentTime:v.currentTime,readyState:v.readyState,seeking:v.seeking,presentedFrames:v.getVideoPlaybackQuality?.().totalVideoFrames??null})),live_text:[...document.querySelectorAll('[aria-live],[role="status"],figcaption')].map(el=>el.textContent.trim())}),fraction));
   }
  }
  await context.close();
 }
}catch(error){report.fatal=String(error);}finally{
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
 await fs.writeFile(path.join(out,'observations.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({states:report.states.length,fatal:report.fatal||null,task_acceptance:'NOT_ESTABLISHED_BY_THIS_PROBE',output:out}));
if(report.fatal)process.exitCode=1;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await observe();
