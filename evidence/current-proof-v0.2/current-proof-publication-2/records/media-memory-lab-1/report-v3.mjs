import { classifyAccounting, accountingVersion } from './accounting-v3.mjs';
const median=values=>{const a=[...values].sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;};
export function summarize({preparation,raw,actions,mediaEvidence,pageErrors,blockedRequests,fatal,after,environment}){
  const issues=[],failures=[];const budget=preparation.budget;
  const counts=Object.fromEntries(Object.keys(budget.minimumSamples).map(k=>[k,raw.filter(v=>v.phase===k).length]));
  for(const [phase,n]of Object.entries(budget.minimumSamples))if(counts[phase]<n)issues.push(`Missing required ${phase} samples: ${counts[phase]}/${n}`);
  if(fatal)issues.push(`Attempt error: ${fatal}`);
  if(pageErrors.length)issues.push('Page errors observed');if(blockedRequests.length)issues.push('Unexpected nonlocal page requests blocked');
  const recomputedAccounting=raw.map(v=>classifyAccounting({counters:v.counters,cdpProcesses:v.cdpProcesses,cdpError:v.cdpError}));
  const incomplete=raw.filter((v,i)=>!recomputedAccounting[i].accountingComplete);if(incomplete.length)issues.push(`${incomplete.length} samples have inaccessible/unknown current ownership or CDP/enumeration failure`);
  if(raw.some((v,i)=>v.accountingComplete!==recomputedAccounting[i].accountingComplete))issues.push('Raw and recomputed lifecycle accounting disagree');
  const sourceUnchanged=Object.entries(preparation.source).every(([k,v])=>after[k]?.sha256===v.sha256);
  if(!sourceUnchanged)issues.push('Source snapshot changed');
  const baseline=raw.filter(v=>v.phase==='baseline'&&v.accountingComplete).map(v=>v.privateBytes);
  const baselineMedian=baseline.length?median(baseline):null;
  const live=raw.filter(v=>v.browserAlive);const peak=live.length?Math.max(...live.map(v=>v.privateBytes)):null;
  const peakSample=live.find(v=>v.privateBytes===peak);
  const delta=peak!==null&&baselineMedian!==null?peak-baselineMedian:null;
  const retained=raw.filter(v=>v.phase==='context-closed').at(-1);
  const postClose=raw.filter(v=>['browser-closed','browser-closed-after-error'].includes(v.phase));
  const surviving=postClose.flatMap(v=>v.counters.rows.filter(r=>['alive','unaccounted-alive'].includes(r.status)).map(r=>({sampleIndex:v.index,identity:r.identity,pid:r.pid,status:r.status})));
  if(peak!==null&&peak>budget.observedPrivatePeakLimitBytes)failures.push('Observed private peak exceeds 768 MiB');
  if(delta!==null&&delta>budget.observedPrivateDeltaFromBaselineMedianLimitBytes)failures.push('Observed private delta exceeds 256 MiB');
  if(retained&&baselineMedian!==null&&retained.privateBytes>baselineMedian+budget.lastContextClosedRetainedPrivateAboveBaselineLimitBytes)failures.push('Last context-closed retained private exceeds baseline +128 MiB');
  if(surviving.length)failures.push('Owned process identity alive after browser close');
  const frames=mediaEvidence?.frames??[];
  const presented={rotor:frames.filter(v=>v.sourceLabel==='rotor'&&v.source==='presented-frame').length,delivery:frames.filter(v=>v.sourceLabel==='delivery'&&v.source==='presented-frame').length};
  const frameSources=[...new Set(frames.map(v=>v.source))];
  if(!presented.rotor||!presented.delivery)issues.push('Actual presented-frame callback proof missing for original or derivative');
  const loaded=raw.find(v=>v.phase==='loaded')?.pageState;
  const swapped=raw.find(v=>v.phase==='source-swap')?.pageState;
  const geometry={rotor:loaded?.media?{width:loaded.media.videoWidth,height:loaded.media.videoHeight}:null,delivery:swapped?.media?{width:swapped.media.videoWidth,height:swapped.media.videoHeight}:null};
  for(const label of ['rotor','delivery'])if(geometry[label]?.width!==preparation.expectedGeometry[label].width||geometry[label]?.height!==preparation.expectedGeometry[label].height)issues.push(`Actual intrinsic ${label} geometry differs/missing`);
  if(!mediaEvidence?.afterDispose?.controller.disposed||mediaEvidence.afterDispose.media.connected||mediaEvidence.afterDispose.fallback.hidden||!mediaEvidence.afterDispose.controls.connected)issues.push('Dispose/remove useful fallback/control proof incomplete');
  if(raw.some(v=>['loaded','forward','reverse-jumps','source-swap'].includes(v.phase)&&(!v.pageState||v.pageState.controller.failed||v.pageState.controller.mode!=='active'||v.pageState.media.readyState<2)))issues.push('Active media/controller state unavailable or failed during required phases');
  const gaps=raw.slice(1).map((v,i)=>v.monotonicMs-raw[i].monotonicMs);
  const cadence={requestedMs:budget.requestedCadenceMs,intervalCount:gaps.length,minMs:gaps.length?Math.min(...gaps):null,medianMs:gaps.length?median(gaps):null,maxMs:gaps.length?Math.max(...gaps):null,gapsAboveWarning:gaps.map((g,i)=>({afterSample:i,gapMs:g})).filter(v=>v.gapMs>budget.samplingGapWarningAboveMs)};
  return{schemaVersion:1,status:failures.length?'FAIL':issues.length?'INCONCLUSIVE':'PASS',scope:budget.scope,measuredAtUtc:raw[0]?.atUtc??null,finishedAtUtc:new Date().toISOString(),
    requirement:'Original audit 36 desktop browser-process memory subcriterion only; independent phase acceptance pending',
    preparationAtUtc:preparation.preparedAtUtc,environment,counts,totalSamples:raw.length,baselinePrivateMedianBytes:baselineMedian,observedPrivatePeakBytes:peak,
    observedPrivatePeakSampleIndex:peakSample?.index??null,observedPrivateDeltaBytes:delta,lastContextClosedPrivateBytes:retained?.privateBytes??null,
    postBrowserCloseSamples:postClose.length,postBrowserCloseSurviving:surviving,identityCount:new Set(raw.flatMap(v=>v.counters.rows.map(r=>r.identity).filter(Boolean))).size,
    sourceUnchanged,actualPresentedFrameCounts:presented,observedFrameSources:frameSources,actualIntrinsicGeometry:geometry,cadence,
    accountingVersion,terminalDepartures:raw.flatMap((v,i)=>recomputedAccounting[i].terminalDepartures.map(t=>({sampleIndex:v.index,phase:v.phase,...t}))),
    secondaryMetricNote:'Working set sums in raw samples may double-count shared resident pages and are not the primary budget metric.',
    fixedBudget:budget,failures,issues,pageErrors,blockedRequests,phaseActions:actions.filter(v=>v.name.startsWith('phase-')),
    limitations:budget.limits,phaseClosure:'PENDING_INDEPENDENT_REVIEW_NOT_SELF_CLOSED'};
}
