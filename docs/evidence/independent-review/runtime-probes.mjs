// Independent finite-output probes. No live providers, network, package install or payment.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const bundle=path.resolve(process.argv[2]);
const out=path.resolve(process.argv[3]);
const modulePaths=['assets/runtime/scroll-video.mjs','assets/runtime/media-provider.mjs'];
const hashes=Object.fromEntries(await Promise.all(modulePaths.map(async name=>[name,createHash('sha256').update(await fs.readFile(path.join(bundle,name))).digest('hex')])));
const {createTimeline}=await import(pathToFileURL(path.join(bundle,modulePaths[0])));
const {MockMediaProvider,BudgetLedger}=await import(pathToFileURL(path.join(bundle,modulePaths[1])));
const results=[];
function probe(id,fn){try{const evidence=fn();results.push({id,status:'PASS',evidence});}catch(error){results.push({id,status:'FAIL',error:error.message});}}
function require(value,message){if(!value)throw new Error(message);}
probe('finite-timeline-opposing-extremes',()=>{
  let rejected=false,value;
  try{value=createTimeline([{time:0,x:1e308},{time:1,x:-1e308}])(.5).x;}catch(error){rejected=true;}
  require(rejected||Number.isFinite(value),'Finite accepted channels emitted nonfinite sample');
  return {rejected,value};
});
probe('finite-timeline-extreme-time-range',()=>{
  let rejected=false,value;
  try{value=createTimeline([{time:-1e308,x:0},{time:1e308,x:100}])(0).x;}catch(error){rejected=true;}
  require(rejected||Number.isFinite(value),'Finite extreme time range emitted nonfinite sample');
  // Rejection is preferable to a silent invalid midpoint; accepting it means its midpoint must be meaningful.
  require(rejected||Math.abs(value-50)<1e-9,'Accepted extreme range sampled an incorrect midpoint');
  return {rejected,value};
});
probe('finite-timeline-same-direction-extremes',()=>{
  const M=Number.MAX_VALUE;
  const cases=[{key:'positive-constant',a:M,b:M},{key:'negative-constant',a:-M,b:-M},{key:'same-positive',a:M,b:M*.99},{key:'same-negative',a:-M,b:-M*.99}];
  return cases.map(c=>{
    const sample=createTimeline([{time:0,x:c.a},{time:1,x:c.b}]);
    let nonfinite=0,maxRelativeError=0;
    for(let i=0;i<=10000;i++){
      const x=sample(i/10000).x;
      if(!Number.isFinite(x))nonfinite++;
      if(c.a===c.b)maxRelativeError=Math.max(maxRelativeError,Math.abs((x-c.a)/c.a));
    }
    require(nonfinite===0,'Same-direction finite extreme channels emitted a nonfinite sample');
    require(maxRelativeError<1e-14,'Constant channel rounding exceeded the declared probe tolerance');
    return {key:c.key,samples:10001,nonfinite,maxRelativeError};
  });
});
probe('provider-does-not-validate-infinite-width',()=>{
  const provider=new MockMediaProvider();
  let rejected=false,asset,validated;
  try{
    const job=provider.generateImage({prompt:'Independent metadata probe',aspectRatio:'1:0.'+'0'.repeat(300)+'1'},{idempotencyKey:'wide'});
    provider.getJobStatus(job.id);provider.getJobStatus(job.id);
    asset=provider.retrieveAsset(job.id);validated=provider.validateAsset(asset);
  }catch(error){rejected=true;}
  require(rejected||(Number.isFinite(asset.width)&&Number.isFinite(asset.height)&&asset.width>0&&asset.height>0),'Accepted request produced nonfinite or zero dimensions');
  return {rejected,asset,validated};
});
probe('provider-rejects-manual-nonfinite-and-string-dimensions',()=>{
  const provider=new MockMediaProvider();
  const bad=[{width:Infinity,height:720},{width:1,height:NaN},{width:'20',height:720},{width:20,height:0}];
  const observations=bad.map(dim=>provider.validateAsset({synthetic:true,provider:'offline-mock',...dim}).valid);
  require(observations.every(valid=>valid===false),'Malformed manually supplied dimensions validated');
  return {observations};
});
probe('ledger-quote-overrun-stops-further-reservation',()=>{
  const ledger=new BudgetLedger({approved:100,scope:'offline independent test'});
  ledger.reserve('one',5);ledger.settle('one',10);
  let blocked=false;try{ledger.reserve('two',1);}catch{blocked=true;}
  require(blocked,'Unreconciled quote overrun did not block the next reservation');
  ledger.refund('one',5);ledger.reserve('two',1);
  return {blocked,snapshot:ledger.snapshot()};
});
probe('provider-rejects-nonfinite-camera-metadata',()=>{
  const provider=new MockMediaProvider({features:['cameraControl']});
  let rejected=false;
  try{provider.generateVideo({prompt:'Offline probe',cameraControl:{orbit:Infinity}},{idempotencyKey:'camera'});}catch{rejected=true;}
  require(rejected,'Nonfinite metadata collapses to null in canonical idempotency JSON');
  return {rejected};
});
const report={evidence_class:'independent-adversarial-runtime-probes',created_at:new Date().toISOString(),node:process.version,input_sha256:hashes,status:results.every(r=>r.status==='PASS')?'PASS':'FAIL',results,limitations:['Optional local runtime only; no live provider generation, real costs, device decode, artistic quality or award readiness tested.']};
await fs.writeFile(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,probes:results.length,failures:results.filter(r=>r.status==='FAIL'),out}));
process.exitCode=report.status==='PASS'?0:1;
