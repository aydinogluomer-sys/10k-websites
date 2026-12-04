// Final prospective preparation only. No browser/server/process measurement.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const target=path.join(dir,'preparation-v3.json');
const preservationPath=path.join(dir,'v3-preservation.json');
if(fs.existsSync(target)||fs.existsSync(preservationPath)||fs.existsSync(path.join(dir,'attempt-3')))throw new Error('Preserve prior final preparation/attempt; no automatic repetition');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const identify=p=>({path:p,bytes:fs.statSync(p).size,sha256:hash(p)});
const originalPath=path.join(dir,'preparation.json'),v2Path=path.join(dir,'preparation-v2.json');
const original=JSON.parse(fs.readFileSync(originalPath,'utf8')),v2=JSON.parse(fs.readFileSync(v2Path,'utf8'));
for(const [label,p]of [['original',original],['v2',v2]])for(const v of [...Object.values(p.source),...Object.values(p.implementation),...Object.values(p.controlArtifacts??{})])if(hash(v.path)!==v.sha256||fs.statSync(v.path).size!==v.bytes)throw new Error(`Preserved ${label} input changed: ${v.path}`);
const env=v2.environment;
const envFiles=[{path:env.nodeExecutable,sha256:env.nodeSha256},{path:env.chromeExecutable,sha256:env.chromeSha256},env.playwrightPackage,env.protocolTypes];
for(const v of envFiles)if(hash(v.path)!==v.sha256)throw new Error(`Prepared environment changed: ${v.path}`);
const archivePath=path.join(dir,'provenance-attempt-1','original-inputs.json');
const archive=JSON.parse(fs.readFileSync(archivePath,'utf8'));
if(archive.count!==18||!archive.rows.every(v=>hash(v.path)===v.expectedSha256))throw new Error('Original 18-byte archive differs');
const offlinePath=path.join(dir,'offline-classification-v3.json');
const offline=JSON.parse(fs.readFileSync(offlinePath,'utf8'));
if(offline.status!=='PASS'||offline.caseCount!==30||!offline.noBrowserServerOrOsProcessProbeExecuted||!offline.noRawObservationReclassified)throw new Error('Required synthetic-only classification checks absent/failed');
// Enumerate only the explicitly owned lab, excluding disposable browser temp files and all new v3 files.
const historical=new Set();
for(const entry of fs.readdirSync(dir,{withFileTypes:true}))if(entry.isFile()&&!entry.name.toLowerCase().includes('v3'))historical.add(path.join(dir,entry.name));
function visit(folder){for(const entry of fs.readdirSync(folder,{withFileTypes:true})){const p=path.join(folder,entry.name);if(entry.isDirectory())visit(p);else if(entry.isFile())historical.add(p);}}
for(const name of ['attempt-1','attempt-2','provenance-attempt-1'])visit(path.join(dir,name));
for(const v of [...Object.values(original.source),...Object.values(original.implementation),...Object.values(v2.implementation),...Object.values(v2.controlArtifacts)])historical.add(v.path);
const preserved=[...historical].sort().map(identify);
fs.writeFileSync(preservationPath,JSON.stringify({atUtc:new Date().toISOString(),scope:'Existing v1/v2 lab/source/evidence/archive files; disposable tmp excluded',count:preserved.length,rows:preserved},null,2)+'\n');
const next=structuredClone(v2);next.schemaVersion=3;next.preparedAtUtc=new Date().toISOString();next.state='FINAL_PROSPECTIVE_V3_NOT_MEASURED';
const replacements={'common.mjs':'common-v3.mjs','collector.ps1':'collector-v3.ps1','run.mjs':'run-v3.mjs','report.mjs':'report-v3.mjs'};
for(const [slot,name]of Object.entries(replacements))next.implementation[slot]=identify(path.join(dir,name));
next.controlArtifacts=Object.fromEntries(['METHOD-v3-ADDENDUM.md','accounting-v3.mjs','offline-classification-v3.mjs','prepare-v3.mjs','sidecar-identities-v3.mjs','metadata-control-v2.mjs'].map(name=>[name,identify(path.join(dir,name))]));
next.lineage={reason:'Final bounded prospective terminal-departure classification and timestamp-label correction',originalPreparation:identify(originalPath),previousPreparation:identify(v2Path),originalInputArchiveReceipt:identify(archivePath),preservedPriorFilesReceipt:identify(preservationPath),offlineClassificationReceipt:identify(offlinePath),
  independentActualReview:identify(path.join(path.dirname(dir),'media-framework-acceptance-1','memory-actual-attempt-2-review.md')),
  changedSlots:Object.keys(replacements),originalPreparedInputCount:18,currentPreparedInputCount:Object.keys(next.source).length+Object.keys(next.implementation).length,controlArtifactCount:Object.keys(next.controlArtifacts).length,environmentFileCount:envFiles.length,
  newAttemptDirectory:path.join(dir,'attempt-3'),oldVerdictsPreserved:['attempt-1 INCONCLUSIVE zero samples, cleanup NOT_MEASURED','attempt-2 INCONCLUSIVE 38 samples'],budgetBytesUnchanged:hash(path.join(dir,'budget.json'))===original.implementation['budget.json'].sha256,noAutomaticFourthAttempt:true};
if(!next.lineage.budgetBytesUnchanged)throw new Error('Budget changed');
fs.writeFileSync(target,JSON.stringify(next,null,2)+'\n');
console.log(JSON.stringify({prepared:target,sha256:hash(target),changedSlots:next.lineage.changedSlots,preparedCount:18,controlCount:6,environmentCount:4,preservedPriorFileCount:preserved.length,budgetBytesUnchanged:true,attempt3Absent:true,noBrowserServerOrProcessProbe:true}));
