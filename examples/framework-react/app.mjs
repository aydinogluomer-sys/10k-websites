import React, {useEffect,useRef,useState} from 'react';
import {createScrollVideo,createTimeline} from '../../assets/runtime/scroll-video.mjs';
const h=React.createElement;
const timeline=createTimeline([{time:0,x:0},{time:1,x:24},{time:2,x:0}]);
function Scene(){
 const video=useRef(null),fallback=useRef(null),heading=useRef(null);
 useEffect(()=>{
  const metrics=globalThis.__lifecycle ||= {setups:0,cleanups:0,active:0,frames:0,states:[]};
  const controller=createScrollVideo({video:video.current,fallback:fallback.current,
   onFrame:({mediaTime,source})=>{metrics.frames++;metrics.source=source;heading.current.style.transform=`translateX(${timeline(mediaTime).x}px)`;},
   onState:state=>{metrics.states.push(state);if(state.mode==='fallback')heading.current.style.transform='none';}});
  metrics.setups++;metrics.active++;globalThis.__scene=controller;
  return()=>{controller.dispose();metrics.cleanups++;metrics.active--;if(globalThis.__scene===controller)globalThis.__scene=null;};
 },[]);
 return h('section',{className:'scene','aria-labelledby':'scene-title'},
  h('div',{className:'scene-copy'},h('p',{className:'eyebrow'},'01 / Material study'),h('h2',{id:'scene-title',ref:heading},'A motion layer. A complete static story.'),h('p',null,'The reference keeps the visitor action and content in HTML. The decorative test film adds no product claim.'),h('a',{href:'#enquiry'},'Review the application →')),
  h('div',{className:'media'},h('video',{ref:video,src:'/probe.mp4',hidden:true,muted:true,playsInline:true,preload:'metadata','aria-hidden':'true'}),h('div',{ref:fallback,className:'poster',role:'img','aria-label':'Original concentric material diagram'},h('span',null,'FORM / 03'),h('i',null),h('small',null,'Static composition'))));
}
export function App({initialRoute='/story'}){
 const [route,setRoute]=useState(initialRoute),[sent,setSent]=useState(false);
 useEffect(()=>{const onPop=()=>setRoute(location.pathname);window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop);},[]);
 const navigate=(event,next)=>{event.preventDefault();history.pushState({},'',next);setRoute(next);setSent(false);};
 return h(React.Fragment,null,
  h('a',{className:'skip',href:'#main'},'Skip to content'),h('header',null,h('a',{href:'/story',onClick:e=>navigate(e,'/story'),className:'brand'},'FORM / studio reference'),h('nav',{'aria-label':'Reference routes'},h('a',{id:'story-link',href:'/story',onClick:e=>navigate(e,'/story'),'aria-current':route==='/story'?'page':undefined},'Story'),h('a',{id:'details-link',href:'/details',onClick:e=>navigate(e,'/details'),'aria-current':route==='/details'?'page':undefined},'Details'))),
  h('main',{id:'main'},h('p',{className:'eyebrow'},'React lifecycle / SSR reference'),h('h1',null,route==='/story'?'One owner. Every lifetime.':'Details stay usable without motion.'),route==='/story'?h(Scene):h('section',{id:'details'},h('h2',null,'A real route exit'),h('p',null,'Leaving the story disposes its video controller. Returning creates one fresh owner. The client enhances identical server-rendered semantic content.'),h('dl',null,h('dt',null,'Static rendering'),h('dd',null,'Server HTML is readable before hydration'),h('dt',null,'Scope'),h('dd',null,'Local reference, not production or device certification'))),
  h('section',{id:'enquiry'},h('h2',null,'Keep the next action visible.'),h('p',null,'This form is a local demonstration; no message is transmitted.'),h('form',{onSubmit:event=>{event.preventDefault();setSent(true);}},h('label',null,'Application',h('input',{name:'application',required:true,defaultValue:'Fixture evaluation'})),h('button',{type:'submit'},'Prepare local summary')),h('p',{id:'confirmation',role:'status'},sent?'Summary prepared locally. No external submission.':''))),
  h('footer',null,'Original reference / no external service / ',h('a',{href:'#main'},'Back to content')));
}
