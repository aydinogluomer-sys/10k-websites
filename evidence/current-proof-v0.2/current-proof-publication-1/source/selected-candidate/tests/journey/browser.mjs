// Browser integration and missing-scope/contrast negative controls. Existing tooling only.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runJourney} from '../../scripts/journey_check.mjs';
const out=process.argv[2], playwright=process.argv[3], executable=process.argv[4];
if(!out||!playwright||!executable) throw Error('usage: node browser.mjs NEW_OUT PLAYWRIGHT BROWSER');
await fs.mkdir(out,{recursive:false});
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="navy"/></svg>');
const html=`<!doctype html><html lang="tr" style="background:white"><meta charset="utf-8"><title>Journey control</title><style>body{color:#111;background:white}button{color:rgb(0,0,0);background:white}.gradient{background:linear-gradient(red,blue)}</style><main><h1>Kaynak doğrusu</h1><img id="part" alt="Original part" src="/part.svg"><button id="ack">Onayla</button><button id="next">Sonraki</button><p id="state" role="status">Bekliyor</p><p class="gradient">Belirsiz arka plan</p></main><script>document.querySelector('#ack').onclick=()=>{document.querySelector('#state').textContent='Tamamlandı';document.querySelector('#ack').remove();document.querySelector('#next').focus();};</script></html>`;
const fixtureHtml=html.replace('</main>','<p id="paint" style="color:black;-webkit-text-fill-color:white;background:white">Painted text</p></main>');
const server=http.createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/part.svg'?'image/svg+xml':'text/html');res.end(req.url==='/part.svg'?svg:fixtureHtml);});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}`;
const contract={schema_version:1,routes:[{id:'dashboard',path:'/',states:[{id:'acknowledged',contrast:['h1'],steps:[{id:'act',action:'click',selector:'#ack'},{id:'status',action:'text',selector:'#state',value:'Tamamlandı'},{id:'next',action:'focused',selector:'#next'}]}]}],locks:[{id:'title',route:'dashboard',state:'acknowledged',selector:'h1',kind:'text',value:'Kaynak doğrusu'}],assets:[{id:'part',route:'dashboard',state:'acknowledged',selector:'#part',sha256:createHash('sha256').update(svg).digest('hex')}]};
const run=async(name,value)=>{const file=path.join(out,name+'.contract.json');await fs.writeFile(file,JSON.stringify(value));return runJourney({url,contract:file,out:path.join(out,name),playwright,executable});};
try {
 const pass=await run('positive',contract);assert.equal(pass.status,'PASS');assert.equal(pass.observations.assets.part.status,'PASS');
 const unknown=structuredClone(contract);unknown.routes[0].states[0].contrast=['.gradient'];assert.equal((await run('unknown-contrast',unknown)).status,'INCONCLUSIVE');
 const absent=structuredClone(contract);absent.routes[0].states[0].contrast=['#unobserved'];assert.equal((await run('missing-contrast',absent)).status,'INCONCLUSIVE');
 const paint=structuredClone(contract);paint.routes[0].states[0].contrast=['#paint'];assert.equal((await run('wrong-text-fill',paint)).status,'FAIL');
 const bad=structuredClone(contract);bad.routes[0].states[0].steps[2].selector='#state';assert.equal((await run('lost-focus',bad)).status,'FAIL');
 const wrong=structuredClone(contract);wrong.assets[0].sha256='0'.repeat(64);assert.equal((await run('wrong-asset',wrong)).status,'FAIL');
 await fs.writeFile(path.join(out,'summary.json'),JSON.stringify({status:'PASS',actual_browser_groups:6,negative_controls:['unknown-contrast','missing-contrast','wrong-text-fill','lost-focus','wrong-asset']},null,2));
 console.log('PASS: six real-browser journey groups; unknown/missing/painted contrast, lost focus, wrong asset are not accepted');
} finally {await new Promise(resolve=>server.close(resolve));}
