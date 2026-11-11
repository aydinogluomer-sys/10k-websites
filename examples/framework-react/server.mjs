import http from 'node:http';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {App} from './app.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const css=`:root{font-family:system-ui,sans-serif;color:#16252c;background:#f4f1e9}*{box-sizing:border-box}body{margin:0}header,main,footer{max-width:1180px;margin:auto;padding:28px}header{display:flex;justify-content:space-between;gap:24px;border-bottom:1px solid #b2b6af}nav{display:flex;gap:24px}a{color:inherit;text-underline-offset:.25em}.brand{text-decoration:none;font-weight:750}.eyebrow{font:600 .75rem/1.5 monospace;text-transform:uppercase;letter-spacing:.15em}h1{font:600 clamp(2.4rem,6vw,5.7rem)/1.04 Georgia,serif;max-width:17ch;letter-spacing:-.04em;margin:60px 0}h2{font:500 clamp(1.7rem,3vw,3rem)/1.12 Georgia,serif;max-width:19ch}p{max-width:57ch;line-height:1.65}.scene{display:grid;grid-template-columns:1fr 1fr;gap:42px;align-items:center;padding:36px 0 70px}.media{min-width:0;aspect-ratio:1;position:relative;background:#d5d7cb}video,.poster{width:100%;height:100%;object-fit:cover}.poster{display:flex;flex-direction:column;justify-content:space-between;padding:30px;color:#193a37;position:absolute;inset:0}.poster i{width:70%;aspect-ratio:1;border-radius:50%;border:30px double #40635a;align-self:center;box-shadow:0 0 0 16px #bcc8b5}section#enquiry{padding:42px 0;border-top:1px solid #b2b6af}form{display:flex;gap:16px;align-items:end;flex-wrap:wrap}label{display:grid;gap:8px}input,button{font:inherit;padding:14px;border:1px solid #43635b;border-radius:0;max-width:100%}button{background:#193a37;color:white;cursor:pointer}:focus-visible{outline:3px solid #955215;outline-offset:5px}footer{border-top:1px solid #b2b6af}.skip{position:absolute;transform:translateY(-200%);padding:12px;background:white}.skip:focus{transform:none}[hidden]{display:none!important}dl{display:grid;grid-template-columns:minmax(100px,1fr) 2fr;gap:16px}dd{margin:0}@media(max-width:620px){header,main,footer{padding:20px}.scene{grid-template-columns:1fr;gap:24px}h1{margin:42px 0}header{flex-wrap:wrap}nav{gap:16px}.scene-copy{order:1}.media{order:0;max-height:330px}.poster{padding:20px}.poster i{border-width:22px}form{display:grid}input{width:100%}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;animation:none!important;transition:none!important}}`;
export function startServer(port=Number(process.env.PORT||8768)){
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(pathname==='/client.js'){res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(path.join(root,'.build/client.js')));return;}
   if(pathname==='/probe.mp4'){res.setHeader('Content-Type','video/mp4');res.end(await fs.readFile(path.join(root,'../runtime-demo/probe.mp4')));return;}
   if(!['/','/story','/details'].includes(pathname)){res.statusCode=404;res.end('Not found');return;}
   const route=pathname==='/'?'/story':pathname;
   const rendered=renderToString(React.createElement(React.StrictMode,null,React.createElement(App,{initialRoute:route})));
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FORM — lifecycle reference</title><style>${css}</style></head><body><div id="root">${rendered}</div><script type="module" src="/client.js"></script></body></html>`);
  }catch(error){res.statusCode=500;res.end('Local reference unavailable');console.error(error);}
 });server.listen(port,'127.0.0.1');return server;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const server=startServer();server.on('listening',()=>console.log(`http://127.0.0.1:${server.address().port}/story`));}
