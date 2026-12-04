import {build} from 'esbuild';
await build({entryPoints:['client.mjs'],bundle:true,format:'esm',outfile:'.build/client.js',platform:'browser',define:{'process.env.NODE_ENV':'"development"'},sourcemap:true});
console.log('Built local development bundle; StrictMode lifecycle checks are enabled.');
