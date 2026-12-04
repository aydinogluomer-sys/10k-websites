import test from 'node:test';
import assert from 'node:assert/strict';
import {validateJourney,assessCoverage,renderedContrast} from '../../scripts/journey_check.mjs';
const contract=()=>({schema_version:1,routes:[{id:'product',path:'/product',states:[{id:'selected',steps:[{id:'confirm',action:'text',selector:'#selection',value:'steel'}]}]}],locks:[{id:'copy',route:'product',state:'selected',selector:'h1',kind:'text',value:'Source truth'}],assets:[{id:'part',route:'product',state:'selected',selector:'img',sha256:'a'.repeat(64)}]});
test('missing task observations remain inconclusive despite passing health',()=>{
 const result=assessCoverage(contract(),{routes:{product:{status:'PASS'}},states:{},locks:{},assets:{},health:'PASS'});
 assert.equal(result.status,'INCONCLUSIVE');assert.deepEqual(result.missing.states,['product/selected']);assert.deepEqual(result.missing.assets,['part']);
});
test('all declared route/state/lock/asset observations are required',()=>{
 const seen={routes:{product:{status:'PASS'}},states:{'product/selected':{status:'PASS'}},locks:{copy:{status:'PASS'}},assets:{part:{status:'PASS'}}};
 assert.equal(assessCoverage(contract(),seen).status,'PASS');seen.locks.copy.status='FAIL';assert.equal(assessCoverage(contract(),seen).status,'FAIL');
 seen.locks.copy.status='PASS';seen.assets.part.status='INCONCLUSIVE';assert.equal(assessCoverage(contract(),seen).status,'INCONCLUSIVE');
});
test('invalid or assertion-free recipes cannot claim coverage',()=>{
 const value=contract();value.routes[0].states[0].steps=[{id:'click',action:'click',selector:'button'}];assert.throws(()=>validateJourney(value),/observable assertion/);
 value.routes[0].states[0].steps=[{id:'bad',action:'pass',selector:'button'}];assert.throws(()=>validateJourney(value));
 const external=contract();external.routes[0].path='//elsewhere.test';assert.throws(()=>validateJourney(external));
 const orphan=contract();orphan.assets[0].state='missing';assert.throws(()=>validateJourney(orphan),/bind/);
 const unsafe=contract();unsafe.routes[0].id='../outside';assert.throws(()=>validateJourney(unsafe),/safe IDs/);
});
const layer=color=>({color,image:'none',opacity:'1',blend:'normal',filter:'none',backdropFilter:'none'});
test('computed alpha layers are composed, with correct normal/large thresholds',()=>{
 const values=renderedContrast([{selector:'p',color:'rgba(0, 0, 0, 0.5)',fontSize:16,fontWeight:400,layers:[layer('rgba(255,255,255,0.5)'),layer('rgb(255,255,255)')]},{selector:'h1',color:'rgb(123,123,123)',fontSize:24,fontWeight:400,layers:[layer('rgb(255,255,255)')]}]);
 assert.equal(values[0].status,'FAIL');assert.equal(values[1].status,'PASS');assert.equal(values[0].threshold,4.5);assert.equal(values[1].threshold,3);
});
test('gradient/image/filter/transparent canvas cannot become guessed contrast passes',()=>{
 for(const changes of [{image:'linear-gradient(red,blue)'},{opacity:'.5'},{filter:'blur(1px)'},{backdropFilter:'blur(2px)'}]) {
  const result=renderedContrast([{selector:'p',color:'rgb(0,0,0)',fontSize:16,fontWeight:400,layers:[{...layer('rgb(255,255,255)'),...changes}]}]);assert.equal(result[0].status,'INCONCLUSIVE');
 }
 assert.equal(renderedContrast([{selector:'p',color:'rgb(0,0,0)',layers:[layer('rgba(0,0,0,0)')]}])[0].status,'INCONCLUSIVE');
 assert.equal(renderedContrast([{selector:'#missing',unobserved:true,layers:[]}])[0].status,'INCONCLUSIVE');
});
test('actual text fill takes precedence over CSS color; unresolved painted text stays inconclusive',()=>{
 const base={selector:'.paint',color:'rgb(0,0,0)',textFillColor:'rgb(255,255,255)',fontSize:16,fontWeight:400,layers:[layer('rgb(255,255,255)')]};
 assert.equal(renderedContrast([base])[0].status,'FAIL');assert.equal(renderedContrast([base])[0].ratio,1);
 assert.equal(renderedContrast([{...base,unsupportedPaint:'Text shadow needs review'}])[0].status,'INCONCLUSIVE');
});
