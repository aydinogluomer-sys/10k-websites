// New versioned preparation; never writes an original prepared input or attempt-1 artifact.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const target=path.join(dir,'preparation-v2.json');
const archive=path.join(dir,'provenance-attempt-1');
if(fs.existsSync(target)||fs.existsSync(archive))throw new Error('Preserve existing version-2 preparation/archive');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const identify=p=>({path:p,bytes:fs.statSync(p).size,sha256:hash(p)});
const oldPath=path.join(dir,'preparation.json');
const old=JSON.parse(fs.readFileSync(oldPath,'utf8'));
const bindings=[...Object.entries(old.source).map(([name,v])=>({group:'source',name,...v})),...Object.entries(old.implementation).map(([name,v])=>({group:'implementation',name,...v}))];
for(const v of bindings)if(hash(v.path)!==v.sha256||fs.statSync(v.path).size!==v.bytes)throw new Error(`Original input changed: ${v.path}`);
const env=old.environment;
const environmentFiles=[{path:env.nodeExecutable,sha256:env.nodeSha256},{path:env.chromeExecutable,sha256:env.chromeSha256},env.playwrightPackage,env.protocolTypes];
for(const v of environmentFiles)if(hash(v.path)!==v.sha256)throw new Error(`Original environment changed: ${v.path}`);
const offline=JSON.parse(fs.readFileSync(path.join(dir,'offline-control-v2.json'),'utf8'));
if(offline.status!=='PASS'||!offline.noBrowserServerOrProcessProbeExecuted)throw new Error('Required no-browser mock control-flow probe absent/failed');
fs.mkdirSync(archive);
const archived=[];
for(const v of bindings){
  const groupDir=path.join(archive,v.group);fs.mkdirSync(groupDir,{recursive:true});
  const destination=path.join(groupDir,path.basename(v.path));
  if(fs.existsSync(destination))throw new Error('Archive name collision');
  fs.copyFileSync(v.path,destination,fs.constants.COPYFILE_EXCL);
  const observed=identify(destination);if(observed.sha256!==v.sha256)throw new Error('Archive byte mismatch');
  archived.push({group:v.group,name:v.name,originalPath:v.path,expectedSha256:v.sha256,...observed});
}
const archiveReceipt=path.join(archive,'original-inputs.json');
fs.writeFileSync(archiveReceipt,JSON.stringify({atUtc:new Date().toISOString(),originalPreparationPath:oldPath,originalPreparationSha256:hash(oldPath),count:archived.length,allMatch:true,rows:archived},null,2)+'\n');
const next=structuredClone(old);
next.schemaVersion=2;next.preparedAtUtc=new Date().toISOString();next.state='PROSPECTIVE_V2_NOT_MEASURED';
next.implementation['run.mjs']=identify(path.join(dir,'run-v2.mjs'));
next.controlArtifacts=Object.fromEntries(['METHOD-v2-ADDENDUM.md','metadata-control-v2.mjs','offline-control-v2.mjs','prepare-v2.mjs','sidecar-identities-v2.mjs'].map(name=>[name,identify(path.join(dir,name))]));
next.lineage={reason:'Optional browser command-line diagnostic caused attempt-1 pre-collection helper failure',originalPreparation:{path:oldPath,sha256:hash(oldPath)},originalInputArchiveReceipt:identify(archiveReceipt),oldAttemptDirectory:path.join(dir,'attempt-1'),oldAttemptVerdict:'INCONCLUSIVE_ZERO_MEMORY_SAMPLES',newAttemptDirectory:path.join(dir,'attempt-2'),replacementBinding:'implementation[run.mjs] path/hash only',originalPreparedInputCount:bindings.length,currentPreparedInputCount:Object.keys(next.source).length+Object.keys(next.implementation).length,environmentFileCount:environmentFiles.length,budgetBytesUnchanged:hash(path.join(dir,'budget.json'))===old.implementation['budget.json'].sha256};
fs.writeFileSync(target,JSON.stringify(next,null,2)+'\n');
console.log(JSON.stringify({prepared:target,originalPreparedInputCount:bindings.length,newPreparedInputCount:next.lineage.currentPreparedInputCount,controlArtifacts:Object.keys(next.controlArtifacts).length,environmentFileCount:environmentFiles.length,budgetBytesUnchanged:next.lineage.budgetBytesUnchanged,noBrowserServerStarted:true}));
