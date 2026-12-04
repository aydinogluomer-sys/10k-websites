import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { lab, Bridge, sleep, powershell, writeJson } from './common.mjs';
const output=path.join(lab,process.argv.includes('--focused-fix')?'offline-check-2.json':'offline-check.json');
if(fs.existsSync(output)) throw new Error('Offline check evidence already exists; retain it');
const parser = "$tokens=$null; $errors=$null; [System.Management.Automation.Language.Parser]::ParseFile('"+path.join(lab,'collector.ps1').replaceAll("'","''")+"',[ref]$tokens,[ref]$errors) | Out-Null; if($errors.Count){$errors | ForEach-Object {$_.Message}; exit 1}; 'PowerShell parser PASS'";
const syntax=execFileSync(powershell,['-NoLogo','-NoProfile','-NonInteractive','-Command',parser],{windowsHide:true,encoding:'utf8'}).trim();
const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{windowsHide:true,stdio:'ignore'});
const bridge=new Bridge(); const known=new Map(); const samples=[];
const sample=async phase=>{
  const value=await bridge.request({op:'sample',rootPid:process.pid,cdpProcesses:[],known:[...known.values()],phase});
  samples.push(value);
  for(const r of value.rows??[]) if(r.status==='alive'&&r.startUtc) known.set(r.identity,{pid:r.pid,startUtc:r.startUtc});
  return value;
};
try {
  const first=await sample('controlled-own-node-tree');
  await sleep(150);
  const second=await sample('controlled-own-node-tree');
  const childIdentity=second.rows.find(r=>r.pid===child.pid&&r.status==='alive');
  const root=second.rows.find(r=>r.pid===process.pid&&r.status==='alive');
  if(!first.enumerationSucceeded||!second.enumerationSucceeded||!childIdentity||!root) throw new Error('Own root/child enumeration absent');
  if(![root,childIdentity].every(r=>Number.isSafeInteger(r.privateBytes)&&r.privateBytes>0&&Number.isSafeInteger(r.workingSetBytes)&&r.workingSetBytes>0&&r.identity.includes('@'))) throw new Error('Real own-process counter/identity check failed');
  if(!first.rows.some(r=>r.identity===childIdentity.identity)) throw new Error('Child identity unstable');
  child.kill(); await new Promise(resolve=>child.once('exit',resolve));
  const third=await sample('controlled-child-terminated');
  if(!third.rows.some(r=>r.identity===childIdentity.identity&&['missing','exited-during-read','identity-reused'].includes(r.status))) throw new Error('Terminated child identity not explicitly accounted');
  writeJson(output,{status:'PASS',kind:'REAL_OWN_NODE_PROCESS_COLLECTOR_CHECK_NOT_CHROME',atUtc:new Date().toISOString(),syntax,rootPid:process.pid,childPid:child.pid,samples,limitations:['No browser/server was started.','Controlled check root includes its owned PowerShell bridge, which is excluded from later Chrome-tree measurements by ownership.']});
  console.log('Offline collector PASS: real own root/child counters, stable identity and terminated child accounting; no Chrome data.');
} catch(error){writeJson(output,{status:'FAIL',kind:'REAL_OWN_NODE_PROCESS_COLLECTOR_CHECK_NOT_CHROME',syntax,error:String(error),samples});throw error;}
finally {child.kill();await bridge.close();}
