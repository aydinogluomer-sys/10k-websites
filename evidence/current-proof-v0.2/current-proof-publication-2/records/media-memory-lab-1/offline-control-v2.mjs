import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {captureEnvironment,postCloseObservations} from './metadata-control-v2.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(dir,'offline-control-v2.json');
if(fs.existsSync(output))throw new Error('Preserve existing control-flow probe evidence');
const events=[];
let mandatoryRetained=false,finalRetained=false;
// Mock API behavior only. No process IDs/counters or Chrome observations are fabricated.
const cdp={async send(method){events.push(method);if(method==='Browser.getVersion')return{testMarker:'MOCK_REQUIRED_VERSION_ONLY'};if(method==='Browser.getBrowserCommandLine')throw new Error('MOCK unsupported optional command');throw new Error('Unexpected mock API');}};
const checks=[];
try {
  events.push('root-identity-persisted-in-mock-control-flow');
  events.push('early-owned-identity-sample-in-mock-control-flow');
  const environment=await captureEnvironment({cdp,base:{testMarker:'MOCK_BASE'},
    onMandatory:async value=>{assert.equal(value.actualBrowserVersion.testMarker,'MOCK_REQUIRED_VERSION_ONLY');mandatoryRetained=true;events.push('mandatory-environment-persisted');},
    onFinal:async value=>{assert.equal(mandatoryRetained,true);assert.equal(value.browserCommandLineDiagnostic.status,'UNAVAILABLE');finalRetained=true;events.push('optional-unavailable-persisted');}});
  assert.equal(finalRetained,true);assert.equal(environment.actualCommandLine,null);
  assert(events.indexOf('mandatory-environment-persisted')<events.indexOf('Browser.getBrowserCommandLine'));
  checks.push('Optional metadata failure is recorded UNAVAILABLE after mandatory persistence and does not throw');
  events.push('workload-would-continue');
  events.push('browser-close-returned-in-mock-control-flow');
  let sampleCount=0,delayCount=0;
  await postCloseObservations({count:3,cadenceMs:1000,
    sample:async()=>{sampleCount++;events.push(`post-close-observation-${sampleCount}`);if(sampleCount===1)throw new Error('MOCK first post-close read error');},
    delay:async ms=>{assert.equal(ms,1000);delayCount++;},onError:error=>events.push(String(error))});
  assert.equal(sampleCount,3);assert.equal(delayCount,2);
  checks.push('Cleanup attempts all three post-close observations even if an individual sample throws');
  let requiredFinalWritten=false;
  await assert.rejects(captureEnvironment({cdp:{async send(){throw new Error('MOCK mandatory version failure');}},base:{},onMandatory:async()=>{},onFinal:async()=>{requiredFinalWritten=true;}}),/mandatory version failure/);
  assert.equal(requiredFinalWritten,false);
  checks.push('Required Browser.getVersion failure remains fatal rather than becoming an optional success');
  fs.writeFileSync(output,JSON.stringify({status:'PASS',kind:'MOCK_OPTIONAL_METADATA_AND_CLEANUP_CONTROL_FLOW_ONLY_NOT_BROWSER_OR_MEMORY',atUtc:new Date().toISOString(),checks,events,noBrowserServerOrProcessProbeExecuted:true},null,2)+'\n');
  console.log('Offline v2 control-flow PASS: mock optional failure isolation, mandatory version failure and three cleanup attempts; no browser/server.');
}catch(error){fs.writeFileSync(output,JSON.stringify({status:'FAIL',kind:'MOCK_CONTROL_FLOW_ONLY_NOT_BROWSER_OR_MEMORY',error:String(error),events,checks},null,2)+'\n');throw error;}
