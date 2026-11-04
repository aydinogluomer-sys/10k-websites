// Original independent delayed-decoder/provider controls against shipped modules.
import { createScrollVideo,createTimeline } from '../../assets/runtime/scroll-video.mjs';
import { BudgetLedger,MockMediaProvider } from '../../assets/runtime/media-provider.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
class DelayedVideo extends EventTarget {
 duration=4;readyState=2;seeking=false;hidden=true;time=0;seeks=[];callbacks=new Map();serial=1;
 get currentTime(){return this.time}set currentTime(v){this.time=v;this.seeking=true;this.seeks.push(v)}
 pause(){}requestVideoFrameCallback(fn){const id=this.serial++;this.callbacks.set(id,fn);return id}cancelVideoFrameCallback(id){this.callbacks.delete(id)}
 seeked(){this.seeking=false;this.dispatchEvent(new Event('seeked'))}
 present(mediaTime){const [id,fn]=this.callbacks.entries().next().value;this.callbacks.delete(id);fn(0,{mediaTime,presentedFrames:id})}
}
const observations={};
const video=new DelayedVideo(),fallback={hidden:false},raf=new Map(),timers=new Map();let serial=0,renderedText=0;const frames=[];
const timeline=createTimeline([{time:0,x:0},{time:2,x:100},{time:4,x:0}]);
const controller=createScrollVideo({video,fallback,eventTarget:null,motionQuery:null,onFrame:f=>{frames.push(f);renderedText=timeline(f.mediaTime).x},
 requestFrame:fn=>{const id=++serial;raf.set(id,fn);return id},cancelFrame:id=>raf.delete(id),
 setTimer:fn=>{const id=++serial;timers.set(id,fn);return id},clearTimer:id=>timers.delete(id)});
const tick=()=>{const work=[...raf.values()];raf.clear();work.forEach(fn=>fn())};
for(const p of [.1,.9,.5,.8])controller.setProgress(p);tick();
const initial={seeks:[...video.seeks],renderedText,pendingRaf:raf.size};
for(const p of [.6,.7,.2])controller.setProgress(p);tick();
assert.equal(video.seeks.length,1);assert.equal(renderedText,0);
video.seeked();tick();assert.equal(video.seeks.length,2);assert.ok(Math.abs(video.seeks.at(-1)-.7998)<1e-9);
assert.equal(renderedText,0);video.present(.5);assert.equal(renderedText,25);
observations.ADV04={status:'PASS',initial,latestSeek:video.seeks.at(-1),presentedFrame:.5,textX:renderedText,frameSource:frames.at(-1).source,maxSimultaneousSeeks:1,scope:'Deterministic delayed-decoder boundary injection; not a real throttled decoder.'};
video.seeked();controller.setProgress(.9);tick();video.seeked();video.present(3.5);const forward=renderedText;
controller.setProgress(.2);tick();video.seeked();video.present(.8);const reverse=renderedText;
controller.setProgress(.9);tick();video.seeked();video.present(3.5);const repeat=renderedText;
assert.equal(forward,25);assert.equal(reverse,40);assert.equal(repeat,forward);
controller.setProgress(.125);tick();video.seeked();video.present(.5);assert.equal(renderedText,25);
observations.ADV05={status:'PASS',sequence:[3.5,.8,3.5,.5],textXs:[forward,reverse,repeat,renderedText],frameSource:frames.at(-1).source};
controller.dispose();assert.equal(raf.size+timers.size+video.callbacks.size,0);
const budget=new BudgetLedger({approved:100,scope:'synthetic authorized offline allowance',unit:'test-units'});budget.reserve('pilot',20);budget.settle('pilot',37);
let blocked;try{budget.reserve('retry',1)}catch(error){blocked=error.message}assert.ok(blocked);assert.equal(budget.snapshot().actual,37);assert.equal(budget.snapshot().reservationOverruns[0].exposure,17);
observations.ADV14={status:'PASS',snapshot:budget.snapshot(),newReservationRejected:blocked,liveProvider:false};
const provider=new MockMediaProvider({submitErrors:[{code:'UNAVAILABLE',message:'injected offline outage',retryable:true,retryAfterMs:250}]});let error;
try{provider.generateVideo({prompt:'original blue plate',durationSeconds:4},{idempotencyKey:'outage'})}catch(e){error={code:e.code,message:e.message,retryable:e.retryable,accepted:e.accepted}}
assert.equal(error.code,'UNAVAILABLE');assert.equal(error.accepted,false);
observations.ADV15={status:'PASS',error,provider:provider.discoverCapabilities(),fallbackProviderCalls:0,outputAsset:null,scope:'Offline mock failure propagation; no live-provider availability tested.'};
await writeFile(process.argv[2],JSON.stringify(observations,null,2)+'\n');console.log(JSON.stringify({status:'PASS',cases:Object.keys(observations)}));
