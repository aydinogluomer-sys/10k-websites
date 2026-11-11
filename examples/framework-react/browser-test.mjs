import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const [out,playwright,executable]=process.argv.slice(2);
if(!out||!playwright||!executable)throw Error('node browser-test.mjs NEW_OUT PLAYWRIGHT_PACKAGE BROWSER');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const output=path.resolve(out);const relativeOutput=path.relative(root,output);
if(!relativeOutput||!relativeOutput.startsWith('..'+path.sep)&&!path.isAbsolute(relativeOutput))throw Error('Output must be outside repository');
await fs.mkdir(out,{recursive:false});
const names=['examples/framework-react/app.mjs','examples/framework-react/client.mjs','examples/framework-react/server.mjs','examples/framework-react/browser-test.mjs','examples/framework-react/build.mjs','examples/framework-react/package.json','examples/framework-react/package-lock.json','examples/framework-react/.build/client.js','examples/runtime-demo/probe.mp4','assets/runtime/scroll-video.mjs'];
async function addDependency(directory){for(const item of await fs.readdir(path.join(root,directory),{withFileTypes:true})){if(item.isSymbolicLink())throw Error('Linked dependency not supported');if(item.isDirectory())await addDependency(path.posix.join(directory,item.name));else if(item.isFile())names.push(path.posix.join(directory,item.name));}}
for(const dependency of ['react','react-dom','scheduler'])await addDependency('examples/framework-react/node_modules/'+dependency);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function inventory(){const result={};for(const name of names.sort())result[name]=hash(await fs.readFile(path.join(root,name)));return result;}
const inputs=await inventory();await fs.writeFile(path.join(out,'inputs-before.json'),JSON.stringify(inputs,null,2)+'\n');
const {startServer}=await import('./server.mjs');
const imported=await import(pathToFileURL(path.join(playwright,'index.js')).href);
const {chromium}=imported.default?.chromium?imported.default:imported;
const server=startServer(0);await new Promise(resolve=>server.listening?resolve():server.once('listening',resolve));
const url=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,executablePath:executable});
const checks=[];const check=(name,actual)=>{assert.ok(actual,name);checks.push({name,status:'PASS'});};
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const html=await (await fetch(url+'/story')).text();check('Server HTML contains content, CTA and static poster before JavaScript',html.includes('One owner. Every lifetime.')&&html.includes('Prepare local summary')&&html.includes('Static composition'));
 await page.goto(url+'/story');await page.waitForFunction(()=>globalThis.__lifecycle?.setups>=2&&globalThis.__lifecycle?.cleanups>=1);
 check('Development StrictMode actually setup/cleanup/setup',await page.evaluate(()=>__lifecycle.setups>=2&&__lifecycle.cleanups>=1&&__lifecycle.active===1));
 check('Hydration has no recoverable errors',await page.evaluate(()=>!(globalThis.__hydrationErrors||[]).length));
 await page.click('#details-link');await page.waitForFunction(()=>__lifecycle.active===0);
 check('Route exit disposes owner and callbacks',await page.evaluate(()=>__scene===null&&__lifecycle.setups===__lifecycle.cleanups));
 await page.click('#story-link');await page.waitForFunction(()=>__lifecycle.active===1);
 check('Route return mounts exactly one fresh owner',await page.evaluate(()=>__lifecycle.setups-__lifecycle.cleanups===1));
 await page.goBack();await page.waitForFunction(()=>__lifecycle.active===0);check('History route exit cleans up',true);
 await page.goForward();await page.waitForFunction(()=>__lifecycle.active===1);check('History route return remounts',true);
 await page.getByRole('button',{name:'Prepare local summary'}).click();check('Local form reaches truthful outcome',(await page.locator('#confirmation').textContent()).includes('No external submission'));
 await page.screenshot({path:path.join(out,'desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});check('Phone composition has no page overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:path.join(out,'phone.png'),fullPage:true});
 await page.evaluate(()=>{__scene.setProgress(.8);__scene.setProgress(.1);__scene.setProgress(.5);});
 await page.waitForFunction(()=>__lifecycle.frames>0);check('Presented frame events observed',await page.evaluate(()=>__lifecycle.source==='presented-frame'));
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>__scene.snapshot().reduced);check('Live reduced motion selects static poster',await page.locator('.poster').isVisible());
 await page.evaluate(()=>{__root.unmount();});check('Root unmount leaves zero active owners',await page.evaluate(()=>__lifecycle.active===0&&__lifecycle.setups===__lifecycle.cleanups));check('No browser runtime errors',errors.length===0);await context.close();
 const staticContext=await browser.newContext({javaScriptEnabled:false});const staticPage=await staticContext.newPage();await staticPage.goto(url+'/story');check('No-JS server route preserves task content',await staticPage.locator('#enquiry').isVisible()&&await staticPage.locator('.poster').isVisible());await staticContext.close();
 const missingContext=await browser.newContext();const missing=await missingContext.newPage();await missing.route('**/probe.mp4',route=>route.abort());await missing.goto(url+'/story');await missing.waitForFunction(()=>__scene?.snapshot().failed);check('Missing media keeps complete static route',await missing.locator('.poster').isVisible()&&await missing.locator('#enquiry').isVisible());await missingContext.close();
 const after=await inventory();await fs.writeFile(path.join(out,'inputs-after.json'),JSON.stringify(after,null,2)+'\n');assert.deepEqual(after,inputs,'Executed project/build/installed React dependency bytes unchanged');
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify({status:'PASS',node:process.version,browser:browser.version(),inputs_sha256:hash(Buffer.from(JSON.stringify(inputs))),input_count:Object.keys(inputs).length,checks,scope:'Actual desktop Chromium/SSR/StrictMode lifecycle; bound project, served build, film, runtime and installed React dependency bytes; no physical-device certification'},null,2)+'\n');console.log(`PASS ${checks.length} actual React/browser lifecycle groups`);
}catch(error){await fs.writeFile(path.join(out,'results.json'),JSON.stringify({status:'FAIL',node:process.version,browser:browser.version(),checks,error:String(error.stack||error)},null,2)+'\n');throw error;
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
