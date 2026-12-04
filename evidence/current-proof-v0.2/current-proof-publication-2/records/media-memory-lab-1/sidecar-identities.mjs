// Independent sidecar: no import of prepared collector/runner/hash helpers.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const phase=process.argv[2];
if(!['before-launch','after-close'].includes(phase))throw new Error('Explicit sidecar phase required');
const output=path.join(dir,`identity-${phase}.json`);
if(fs.existsSync(output))throw new Error('Preserve existing sidecar identity receipt');
const preparationPath=path.join(dir,'preparation.json');
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const preparation=JSON.parse(fs.readFileSync(preparationPath,'utf8'));
const prepared=Object.entries({...preparation.source,...preparation.implementation}).map(([name,v])=>({name,category:'prepared-input',path:v.path,expectedSha256:v.sha256,expectedBytes:v.bytes}));
const environment=[
  {name:'node-executable',path:preparation.environment.nodeExecutable,expectedSha256:preparation.environment.nodeSha256},
  {name:'chrome-executable',path:preparation.environment.chromeExecutable,expectedSha256:preparation.environment.chromeSha256},
  {name:'playwright-package',path:preparation.environment.playwrightPackage.path,expectedSha256:preparation.environment.playwrightPackage.sha256},
  {name:'protocol-types',path:preparation.environment.protocolTypes.path,expectedSha256:preparation.environment.protocolTypes.sha256},
].map(v=>({...v,category:'environment-file'}));
const startedAtUtc=new Date().toISOString();
const rows=[...prepared,...environment].map(v=>{try{const stat=fs.statSync(v.path);const observedSha256=digest(v.path);return{...v,observedSha256,observedBytes:stat.size,observedAtUtc:new Date().toISOString(),matches:observedSha256===v.expectedSha256&&(v.expectedBytes===undefined||stat.size===v.expectedBytes)};}catch(error){return{...v,matches:false,error:String(error)};}});
const result={phase,startedAtUtc,finishedAtUtc:new Date().toISOString(),preparationPath,preparationSha256:digest(preparationPath),preparedInputCount:prepared.length,environmentCount:environment.length,allMatch:rows.every(v=>v.matches),rows};
fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({phase,preparedInputCount:prepared.length,environmentCount:environment.length,allMatch:result.allMatch,output}));
if(!result.allMatch)process.exitCode=1;
