// Same local-only static/SPA transport for all arms. No remote proxy or install.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.mp4':'video/mp4','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
export async function startServer(root, port=0){
 root=await fs.realpath(root);
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
   const decoded=decodeURIComponent(url.pathname);
   let file=path.resolve(root,'.'+decoded);
   if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);res.end('Outside project');return;}
   let stat;
   try{stat=await fs.stat(file);if(stat.isDirectory()){file=path.join(file,'index.html');stat=await fs.stat(file);}}
   catch{if(!path.extname(decoded)){file=path.join(root,'index.html');stat=await fs.stat(file);}else throw Error('Missing');}
   const real=await fs.realpath(file);
   if(!real.startsWith(root+path.sep)){res.writeHead(403);res.end('Outside project');return;}
   const headers={'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store','accept-ranges':'bytes'};
   const bytes=await fs.readFile(real);const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
   if(range){const begin=Number(range[1]);const end=range[2]?Math.min(Number(range[2]),stat.size-1):stat.size-1;
    if(begin>end||begin>=stat.size){res.writeHead(416,{'content-range':`bytes */${stat.size}`});res.end();return;}
    res.writeHead(206,{...headers,'content-range':`bytes ${begin}-${end}/${stat.size}`,'content-length':end-begin+1});res.end(bytes.subarray(begin,end+1));
   }else{res.writeHead(200,{...headers,'content-length':bytes.length});res.end(bytes);}
  }catch{res.writeHead(404);res.end('Local file unavailable');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 return {server,origin:`http://127.0.0.1:${server.address().port}`};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);const opt=(name,fallback)=>{const i=args.indexOf('--'+name);return i>=0?args[i+1]:fallback;};
 const {origin}=await startServer(path.resolve(opt('root','.')),Number(opt('port','0')));console.log(origin);
}
