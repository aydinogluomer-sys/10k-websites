import test from 'node:test';
import assert from 'node:assert/strict';
import {createScrollVideo} from '../../assets/runtime/scroll-video.mjs';
test('video already failed before controller setup selects failed static state without scheduling work',()=>{
 const video=new EventTarget();Object.assign(video,{hidden:true,error:{code:4},duration:NaN,readyState:0,currentTime:0,pause(){}});
 const fallback={hidden:false},states=[],queue=new Map();let next=0;
 const controller=createScrollVideo({video,fallback,eventTarget:new EventTarget(),motionQuery:null,
  requestFrame:fn=>{queue.set(++next,fn);return next;},cancelFrame:id=>queue.delete(id),onState:state=>states.push(state)});
 assert.equal(controller.snapshot().failed,true);
 assert.equal(controller.snapshot().mode,'fallback');assert.equal(states.at(-1).reason,'media-error');
 assert.equal(fallback.hidden,false);assert.equal(queue.size,0);
 controller.dispose();assert.equal(controller.snapshot().disposed,true);
});
