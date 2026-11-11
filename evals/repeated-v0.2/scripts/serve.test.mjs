import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {startServer} from './serve.mjs';
test('identical local transport supports React direct routes and exact media ranges',async()=>{
 const tempBase=path.join(path.dirname(fileURLToPath(import.meta.url)),'.test-tmp');await fs.mkdir(tempBase,{recursive:true});
 const root=await fs.mkdtemp(path.join(tempBase,'paired-transport-'));
 await fs.writeFile(path.join(root,'index.html'),'<main>Owned fixture</main>');
 await fs.writeFile(path.join(root,'owned.mp4'),Buffer.from([0,1,2,3,4,5]));
 const {server,origin}=await startServer(root);
 try{
  assert.equal(await (await fetch(origin+'/equipment/KB-014')).text(),'<main>Owned fixture</main>');
  const range=await fetch(origin+'/owned.mp4',{headers:{range:'bytes=2-4'}});
  assert.equal(range.status,206);assert.equal(range.headers.get('content-range'),'bytes 2-4/6');
  assert.deepEqual([...new Uint8Array(await range.arrayBuffer())],[2,3,4]);
  assert.equal((await fetch(origin+'/owned.mp4',{headers:{range:'bytes=9-'}})).status,416);
  assert.equal((await fetch(origin+'/not-a-file.js')).status,404);
  assert.equal((await fetch(origin+'/%2e%2e%5Coutside-secret.txt')).status,403);
 }finally{await new Promise(resolve=>server.close(resolve));assert.ok(path.resolve(root).startsWith(path.resolve(tempBase)+path.sep));await fs.rm(root,{recursive:true,force:true});}
});
