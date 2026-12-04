import test from 'node:test';
import assert from 'node:assert/strict';
import {allowsObservationRequest as allowsUiRequest} from '../scripts/browser_probe.mjs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL,fileURLToPath} from 'node:url';
const origin='http://127.0.0.1:6123';
const cases=[
 ['current case root','http://127.0.0.1:6123/',true],
 ['current UI route and query','http://127.0.0.1:6123/ekipman/KB-014?tab=one',true],
 ['port prefix counterexample','http://127.0.0.1:61234/data',false],
 ['other local case port','http://127.0.0.1:6124/',false],
 ['userinfo changes host','http://127.0.0.1:6123@external.invalid/',false],
 ['userinfo even on same host','http://dummy@127.0.0.1:6123/',false],
 ['hostname suffix','http://127.0.0.1.external.invalid:6123/',false],
 ['different scheme','https://127.0.0.1:6123/',false],
 ['embedded image','data:image/svg+xml,%3Csvg%3E%3C/svg%3E',true],
 ['local object URL','blob:http://127.0.0.1:6123/opaque-id',true],
 ['foreign object URL','blob:https://external.invalid/opaque-id',false],
 ['object URL credentials','blob:http://dummy@127.0.0.1:6123/opaque-id',false],
 ['file source','file:///C:/private/source.js',false],
 ['script URL','javascript:alert(1)',false],
 ['invalid URL','not a URL',false]
];
for(const [name,url,allowed] of cases)test(name,()=>assert.equal(allowsUiRequest(url,origin),allowed));
test('invalid controller origin rejects',()=>assert.equal(allowsUiRequest(origin,'http://external.invalid'),false));

test('import does not run observer filesystem or browser work',()=>{
 const target=new URL('../scripts/browser_probe.mjs',import.meta.url).href;
 const code="const fs=(await import('node:fs/promises')).default; fs.mkdir=async()=>{throw Error('IMPORT_SIDE_EFFECT')}; await import("+JSON.stringify(target)+"); console.log('IMPORTED_WITHOUT_OBSERVER_IO');";
 assert.equal(execFileSync(process.execPath,['--input-type=module','--eval',code],{encoding:'utf8'}).trim(),'IMPORTED_WITHOUT_OBSERVER_IO');
});
