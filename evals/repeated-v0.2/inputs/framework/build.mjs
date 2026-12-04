import {build} from 'esbuild';
await build({entryPoints:['client.mjs'],bundle:true,format:'esm',outfile:'.build/app.js',platform:'browser',define:{'process.env.NODE_ENV':'"production"'}});
console.log('Local React build complete.');
