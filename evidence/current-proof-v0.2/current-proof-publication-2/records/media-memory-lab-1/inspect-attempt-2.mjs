// Read-only builder inspection. Does not alter original verdict, inputs or raw evidence.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const attempt=path.join(dir,'attempt-2');
const output=path.join(dir,'attempt-2-builder-inspection.json');
if(fs.existsSync(output))throw new Error('Preserve existing inspection');
const json=name=>JSON.parse(fs.readFileSync(path.join(attempt,name),'utf8'));
const lines=name=>fs.readFileSync(path.join(attempt,name),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const samples=lines('samples.jsonl'),actions=lines('actions.jsonl'),report=json('report.json');
const median=values=>{const a=[...values].sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;};
const totals=samples.map(s=>({index:s.index,phase:s.phase,privateBytes:s.counters.rows.filter(r=>r.status==='alive').reduce((sum,r)=>sum+r.privateBytes,0)}));
const recomputedBaseline=median(totals.filter(s=>s.phase==='baseline'&&samples[s.index].accountingComplete).map(s=>s.privateBytes));
const recomputedPeak=Math.max(...totals.filter(s=>samples[s.index].browserAlive).map(s=>s.privateBytes));
const lastContext=totals.filter(s=>s.phase==='context-closed').at(-1);
const incomplete=samples.filter(s=>!s.accountingComplete).map(s=>({index:s.index,phase:s.phase,atUtc:s.atUtc,enumerationSucceeded:s.counters.enumerationSucceeded,cdpError:s.cdpError,cdpUnaccounted:s.cdpUnaccounted,
  rows:s.counters.rows.filter(r=>r.status!=='alive'&&r.ownership.some(v=>v.startsWith('cdp:'))),classification:'Current CDP candidate missing at .NET read; incomplete accounting retained, not assumed zero/private-memory PASS'}));
const closed=samples.filter(s=>s.phase==='browser-closed');
const knownIdentities=[...new Set(samples.flatMap(s=>s.counters.rows.filter(r=>r.status==='alive').map(r=>r.identity)))];
const cleanup={scope:'Eight actually observed PID+StartTime identities and current owned descendant enumeration; two earlier unreadable transient CDP candidates remain part of overall INCONCLUSIVE accounting',rootPid:report.environment.rootPid,
  browserCloseReturnedAtUtc:actions.find(a=>a.name==='browser-close-returned')?.atUtc??null,knownIdentityCount:knownIdentities.length,
  samples:closed.map(s=>({index:s.index,atUtc:s.atUtc,enumerationSucceeded:s.counters.enumerationSucceeded,accountingComplete:s.accountingComplete,currentOwnedPids:s.counters.currentOwnedPids??[],
    privateBytes:s.privateBytes,rows:s.counters.rows.map(r=>({pid:r.pid,startUtc:r.startUtc,identity:r.identity,status:r.status,sampledAtUtc:r.sampledAtUtc}))})),
  allKnownIdentitiesMissingAllThree:closed.length===3&&closed.every(s=>s.accountingComplete&&knownIdentities.every(id=>s.counters.rows.some(r=>r.identity===id&&r.status==='missing'))),
  noObservedOwnedAliveAfterClose:closed.length===3&&closed.every(s=>!s.counters.rows.some(r=>['alive','unaccounted-alive'].includes(r.status))),
  runnerExitCode:1,bridgeQuitAndServerCloseAwaitedByRunner:true,
  limitations:['No continuous lifetime observation.','This does not retrospectively repair attempt-1 cleanup or account missing .NET counters in samples 9/26.','Bridge quit/server cleanup are control-flow evidence plus invocation exit; the bridge itself is excluded from browser-tree counters.']};
const seekTimeline=actions.filter(a=>a.name==='seek-settled').map(settled=>{
  const request=actions.filter(a=>a.name==='seek-request'&&a.monotonicMs<=settled.monotonicMs).at(-1);
  const nextMutation=actions.find(a=>a.monotonicMs>settled.monotonicMs&&['seek-request','source-swap-request','dispose-remove','context-close-request','browser-close-request'].includes(a.name));
  const matchingSamples=samples.filter(s=>s.monotonicMs>=settled.monotonicMs&&(!nextMutation||s.monotonicMs<nextMutation.monotonicMs));
  return{label:settled.label,values:settled.values,requestAtUtc:request?.atUtc??null,settledAtUtc:settled.atUtc,settledMonotonicMs:settled.monotonicMs,
    settledMediaTime:settled.snapshot.media.currentTime,sourceLabel:settled.snapshot.sourceLabel,readyState:settled.snapshot.media.readyState,
    nextMutationAtUtc:nextMutation?.atUtc??null,whollyPostSettleBeforeNextMutationSamples:matchingSamples.map(s=>({index:s.index,phase:s.phase,atUtc:s.atUtc,monotonicMs:s.monotonicMs,accountingComplete:s.accountingComplete}))};
});
const original=JSON.parse(fs.readFileSync(path.join(dir,'preparation.json'),'utf8'));
const original18Unchanged=[...Object.values(original.source),...Object.values(original.implementation)].every(v=>hash(v.path)===v.sha256);
const inputNames=['report.json','samples.jsonl','actions.jsonl','environment.json','media-evidence.json','root-observation.json','initial-owned-identities.json'];
const inputs=Object.fromEntries(inputNames.map(name=>[name,{path:path.join(attempt,name),sha256:hash(path.join(attempt,name))}]));
const result={kind:'BUILDER_READ_ONLY_INSPECTION_NOT_INDEPENDENT_ACCEPTANCE',atUtc:new Date().toISOString(),retainedVerdict:report.status,verdictUnchanged:true,inputs,original18Unchanged,
  identitySidecars:{before:JSON.parse(fs.readFileSync(path.join(dir,'identity-v2-before-launch.json'),'utf8')).allMatch,after:JSON.parse(fs.readFileSync(path.join(dir,'identity-v2-after-close.json'),'utf8')).allMatch},
  sampleCount:samples.length,incomplete,
  arithmeticCheck:{baselinePrivateMedianBytes:recomputedBaseline,observedPrivatePeakBytes:recomputedPeak,observedPrivateDeltaBytes:recomputedPeak-recomputedBaseline,lastContextClosedPrivateBytes:lastContext.privateBytes,
    matchesRetainedReport:recomputedBaseline===report.baselinePrivateMedianBytes&&recomputedPeak===report.observedPrivatePeakBytes&&recomputedPeak-recomputedBaseline===report.observedPrivateDeltaBytes&&lastContext.privateBytes===report.lastContextClosedPrivateBytes,
    note:'Observed sums only. Missing candidate counters prevent whole-run budget PASS despite no observed numerical excess.'},
  cadence:report.cadence,initialization:{firstSample:samples[0].atUtc,firstCollectorDurationMs:samples[0].collectorDurationMs,firstBaseline:samples.find(s=>s.phase==='baseline').atUtc,
    interpretation:'The 4976.5ms first-to-baseline gap spans initial bridge/identity capture and optional metadata while no fixture context existed. It is retained and excludes continuous-peak claims.',
    environmentLaunchAtUtcFieldMeaning:'This version records environment capture time in launchAtUtc; actual browser-launch-request timestamp is authoritative for launch order.'},
  seekTimeline,cleanup,limitations:report.limitations,phaseAcceptance:'PENDING_ROOT_AND_INDEPENDENT_REVIEW_NOT_SELF_CLOSED'};
fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({retainedVerdict:result.retainedVerdict,samples:samples.length,incomplete:incomplete.map(v=>({index:v.index,phase:v.phase})),original18Unchanged,cleanupAllEightKnownMissingThreeTimes:cleanup.allKnownIdentitiesMissingAllThree,seekActions:seekTimeline.length,postSettleSampleCounts:seekTimeline.map(v=>v.whollyPostSettleBeforeNextMutationSamples.length),output}));
