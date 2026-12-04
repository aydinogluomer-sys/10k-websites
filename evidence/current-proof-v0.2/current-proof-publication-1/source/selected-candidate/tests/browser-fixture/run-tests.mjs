#!/usr/bin/env node
// Original fixture harness. Uses an explicitly installed browser; never downloads dependencies.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runBrowserChecks, parseArgs, validateRecipe, protectApprovedOutput, main as verifierMain } from '../../scripts/browser_check.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), value = key => args[args.indexOf(key) + 1];
if (!args.includes('--playwright') || !args.includes('--executable') || !args.includes('--out')) throw new Error('Usage: node run-tests.mjs --playwright PACKAGE --executable BROWSER --out EVIDENCE_DIR');
const out = path.resolve(value('--out'));
await fs.mkdir(out, { recursive: true });
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
const sourceFiles=['../../scripts/browser_check.mjs','run-tests.mjs','index.html','recipe.json','plate.svg'];
const sourceHashes={};for(const file of sourceFiles)sourceHashes[file]=sha(await fs.readFile(path.resolve(here,file)));
const results = [];
const record = (name, details) => results.push({ name, status: 'passed', ...details });
assert.throws(() => parseArgs(['--url','https://example.com','--out','x']), /loopback/);
assert.throws(() => validateRecipe({ steps: [{ id:'x',action:'evaluate',selector:'body'}] }), /supported/);
assert.throws(() => validateRecipe({ steps: [{ id:'x',action:'click',selector:'a'}, { id:'x',action:'click',selector:'b'}] }), /unique/);
record('argument and recipe negative paths', { assertions: 3 });
const protectedOutput = await fs.mkdtemp(path.join(os.tmpdir(),'10k-baseline-test-'));
const approvedSource=JSON.stringify({approval:{status:'approved'},sentinel:'original accepted content'});
await fs.writeFile(path.join(protectedOutput,'320-normal.json'),approvedSource);
await assert.rejects(protectApprovedOutput(protectedOutput),/accepted baseline/);
assert.equal(await fs.readFile(path.join(protectedOutput,'320-normal.json'),'utf8'),approvedSource);
record('accepted baseline overwrite refused',{assertions:2,note:'Synthetic approval marker only; no project baseline approved.'});
await fs.unlink(path.join(protectedOutput,'320-normal.json'));await fs.rmdir(protectedOutput);
const unavailableDir=path.join(out,'unavailable-test');
await assert.rejects(verifierMain(['--url','http://127.0.0.1:1','--out',unavailableDir,'--playwright',path.join(out,'nonexistent-playwright-package')]),/ENOENT/);
const unavailable=JSON.parse(await fs.readFile(path.join(unavailableDir,'browser-report.json'),'utf8'));
assert.equal(unavailable.status,'unavailable');assert.deepEqual(unavailable.cases,[]);
record('unavailable capability reports no pass',{assertions:3});
const server = http.createServer(async (req,res) => {
  const pathname = new URL(req.url,'http://localhost').pathname;
  if(pathname==='/range-plate.svg'){
    const full=await fs.readFile(path.join(here,'plate.svg')),partial=full.subarray(0,64);
    res.writeHead(206,{'Content-Type':'image/svg+xml','Content-Range':`bytes 0-63/${full.length}`,'Content-Length':partial.length,'Cache-Control':'no-store'});res.end(partial);return;
  }
  if (!['/','/index.html','/plate.svg','/lazy-plate.svg'].includes(pathname)) { res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');return; }
  try {
    const file = pathname.endsWith('plate.svg') ? 'plate.svg' : 'index.html';
    res.writeHead(200,{'Content-Type': file.endsWith('svg')?'image/svg+xml':'text/html','Cache-Control':'no-store'});
    res.end(await fs.readFile(path.join(here,file)));
  } catch { res.writeHead(500);res.end('Fixture read failed'); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const options = { playwright:value('--playwright'), executable:value('--executable'), recipe:path.join(here,'recipe.json'), timeout:10000 };
const run = async (name,query) => runBrowserChecks({...options,url:`${base}/?${query}`,out:path.join(out,name)});
try {
  for (const mode of ['industrial','product','dashboard','portfolio']) {
    const report = await run(mode,`mode=${mode}`);
    assert.equal(report.status,'passed',JSON.stringify(report.cases.filter(item=>item.status!=='passed')));
    assert.equal(report.cases.length,12);
    for (const item of report.cases) {
      const snapshot=JSON.parse(await fs.readFile(path.join(out,mode,item.snapshot),'utf8'));
      assert.equal(snapshot.approval.status,'candidate');
      assert.equal(Object.keys(snapshot.interactions).length,14);
      assert.deepEqual(snapshot.sections,['hero','evidence','details','footer']);
      assert.equal(snapshot.motion.temporal_verification,'not_run');
      assert.match(snapshot.assets['hero-component'].sha256,/^[a-f0-9]{64}$/);
    }
    record(`${mode} browser matrix`,{ cases:12,interaction_steps_per_case:14,node:report.node,playwright:report.playwright,browser:report.browser });
    console.log(`${mode}: 12 browser cases passed`);
  }
  const failures=await run('injected-failures','mode=industrial&overflow&broken&missing&pageerror&partial');
  assert.equal(failures.status,'failed');
  for(const item of failures.cases) {
    assert.equal(item.status,'failed');
    const checks=item.failures.map(f=>f.check);
    for(const check of ['interaction','horizontal_overflow','broken_image','pageerrors','http_errors'])assert.ok(checks.includes(check),`${item.name}: missing ${check}`);
    const partial=item.partial_responses.find(response=>response.url.endsWith('/range-plate.svg'));
    assert.equal(partial?.status,206);assert.match(partial.content_range,/^bytes 0-63\/[0-9]+$/);assert.equal(partial.bytes,64);assert.match(partial.partial_sha256,/^[a-f0-9]{64}$/);
    const snapshot=JSON.parse(await fs.readFile(path.join(out,'injected-failures',item.snapshot),'utf8'));
    assert.equal(snapshot.assets['partial-control'].sha256,null);
    assert.equal(snapshot.assets['partial-control'].identity_verification,'unverified_partial_response');
    assert.equal(snapshot.assets['hero-component'].decode_verification,'decode_error','A completed missing image must remain a real decode error.');
    assert.ok(!Object.hasOwn(snapshot.assets['partial-control'],'content_range'),'Range scheduling belongs to report evidence, not canonical asset identity.');
  }
  record('injected error controls detected',{ cases:12,expected_failures:['interaction','horizontal_overflow','broken_image','pageerrors','http_errors'],partial_response_identity:'206 retained as partial evidence; no full asset hash claimed'});
  console.log('injected failures: 12 cases correctly rejected');
  const local=await run('local-change','mode=industrial&local-change');
  const regression=await run('footer-regression','mode=industrial&local-change&footer-regression');
  assert.equal(local.status,'passed');assert.equal(regression.status,'passed'); // Browser health is distinct from approved-design drift.
  for(const item of local.cases) {
    const load=async folder=>JSON.parse(await fs.readFile(path.join(out,folder,item.snapshot),'utf8'));
    const baseline=await load('industrial'),candidate=await load('local-change'),drift=await load('footer-regression');
    assert.notEqual(baseline.text.headline,candidate.text.headline);
    assert.equal(baseline.text.footer,candidate.text.footer);
    assert.notEqual(candidate.text.footer,drift.text.footer);
    assert.equal(candidate.assets['hero-component'].sha256,baseline.assets['hero-component'].sha256);
  }
  record('existing-site scoped change and unrelated footer drift captured',{ cases:24,changed:'text.headline',unauthorized_drift:'text.footer',note:'Approval-aware comparator is tested separately; candidate captures remain candidates.' });
  console.log('local change / footer regression snapshots: 24 cases passed');
  const typography=await run('typography-change','mode=industrial&typography-change');
  assert.equal(typography.status,'passed');
  let typographyFlowChanges=0;
  for(const item of typography.cases){
    const baseline=JSON.parse(await fs.readFile(path.join(out,'industrial',item.snapshot),'utf8'));
    const changed=JSON.parse(await fs.readFile(path.join(out,'typography-change',item.snapshot),'utf8'));
    assert.deepEqual(changed.capture,baseline.capture,'Typography edits must remain comparable capture environments.');
    assert.notDeepEqual(changed.tokens['type:headline'],baseline.tokens['type:headline']);
    if(JSON.stringify(changed.geometry.hero)!==JSON.stringify(baseline.geometry.hero))typographyFlowChanges++;
  }
  assert.ok(typographyFlowChanges>0,'Responsive typography should affect document flow in at least one tested layout.');
  record('typography changes remain design-domain differences',{cases:12,same_capture_fingerprint:true,changed:'tokens.type:headline; geometry.hero when flow changes',flow_changed_cases:typographyFlowChanges,note:'Comparator must evaluate authorization; never report INCONCLUSIVE solely for CSS font-size edits.'});
  console.log('typography change: 12 cases preserve capture identity and expose design drift');
  const lazy=await run('lazy-images','mode=industrial&lazy');
  assert.equal(lazy.status,'passed');
  for(const item of lazy.cases){
    const image=item.unverified_images.find(image=>image.src.endsWith('/lazy-plate.svg'));
    assert.deepEqual({verification:image?.verification,reason:image?.reason},{verification:'unverified',reason:'deferred_lazy'});
    assert.equal(item.image_verification,'partial');
    assert.ok(!item.failures.some(failure=>failure.check==='broken_image'),'An unloaded lazy image is unverified, not a decode failure.');
    const snapshot=JSON.parse(await fs.readFile(path.join(out,'lazy-images',item.snapshot),'utf8'));
    assert.equal(snapshot.assets['lazy-control'].decode_verification,'deferred_lazy');
    assert.equal(snapshot.assets['lazy-control'].sha256,null);
    assert.equal(snapshot.assets['lazy-control'].identity_verification,'unverified_pending_image');
  }
  record('below-fold lazy images stay explicitly unverified',{cases:12,health:'passed',image_verification:'partial',lazy_identity:'unverified_pending_image',completed_decode_errors:'still rejected by injected-failure controls'});
  console.log('lazy images: 12 cases avoid false failure and retain explicit unverified identity');
} finally { await new Promise(resolve=>server.close(resolve)); }
for(const file of sourceFiles)assert.equal(sha(await fs.readFile(path.resolve(here,file))),sourceHashes[file],`Source changed during browser run: ${file}`);
const summary={schema_version:1,status:'passed',created_at:new Date().toISOString(),source_sha256:sourceHashes,results,total_browser_contexts:108,limitations:['Synthetic fixtures only; no paid/live providers, physical devices, WCAG certification or field performance.', 'Four modes are local branded verification fixtures, not evidence of award-level creative output.', 'Static snapshots explicitly record temporal verification as not_run.', 'Unrequested below-fold lazy images remain unverified; health checks do not claim they decoded or have verified asset identity.']};
await fs.writeFile(path.join(out,'test-summary.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary));
