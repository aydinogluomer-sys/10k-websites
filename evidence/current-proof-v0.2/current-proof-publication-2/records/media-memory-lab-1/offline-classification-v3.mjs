// Synthetic classifier inputs only. No OS memory data or Chrome observations are produced.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {classifyAccounting,isEvidencedTerminalDeparture,microsecondIdentityTime} from './accounting-v3.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(dir,process.argv.includes('--focused-fix')?'offline-classification-v3-2.json':'offline-classification-v3.json');
if(fs.existsSync(output))throw new Error('Preserve existing v3 controlled-check result');
const checks=[];
const creation='2026-01-01T00:00:00.0000000Z';
const rowBase={pid:12345,parentPid:12344,name:'MOCK_PROCESS_NOT_OBSERVED',creationTimeUtc:creation,cimIdentity:`12345@${creation}`,ownership:['cdp:MOCK'],startUtc:null,identity:null,status:'missing',privateBytes:null,workingSetBytes:null,
  readStartedAtUtc:'2026-01-01T00:00:01.2000000Z',readFinishedAtUtc:'2026-01-01T00:00:01.3000000Z',lookupStage:'get-process-by-id',exitObserved:false,
  exceptionType:'System.Management.Automation.MethodInvocationException',exceptionBaseType:'System.ArgumentException',exceptionChain:['System.Management.Automation.MethodInvocationException','System.ArgumentException'],
  terminalConfirmation:{startedAtUtc:'2026-01-01T00:00:01.3000001Z',finishedAtUtc:'2026-01-01T00:00:01.4000000Z',lookupStage:'get-process-by-id',status:'missing-at-lookup',exceptionType:'System.Management.Automation.MethodInvocationException',exceptionBaseType:'System.ArgumentException',startUtc:null,exitObserved:false}};
const countersBase={enumerationSucceeded:true,enumerationStartedAtUtc:'2026-01-01T00:00:01.0000000Z',enumerationFinishedAtUtc:'2026-01-01T00:00:01.1000000Z',currentOwnedPids:[12345],rows:[]};
function scenario(name,mutate,expected,{current=true,cdp=true,enumeration=true,cdpError=null,extraRows=[]}={}){
  const row=structuredClone(rowBase);mutate?.(row);
  const counters={...structuredClone(countersBase),enumerationSucceeded:enumeration,currentOwnedPids:current?[12345]:[],rows:[row,...extraRows]};
  const before=JSON.stringify(counters);
  const actual=classifyAccounting({counters,cdpProcesses:cdp?[{id:12345,type:'MOCK'}]:[],cdpError});
  assert.equal(actual.accountingComplete,expected,name);assert.equal(JSON.stringify(counters),before,'Classifier mutates raw input');
  checks.push({name,expectedAccountingComplete:expected,actualAccountingComplete:actual.accountingComplete,terminalDepartureCount:actual.terminalDepartures.length});
  return{row,counters,actual};
}
try{
  const ps='C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
  const collector=path.join(dir,'collector-v3.ps1').replaceAll("'","''");
  const parser="$tokens=$null;$errors=$null;[System.Management.Automation.Language.Parser]::ParseFile('"+collector+"',[ref]$tokens,[ref]$errors)|Out-Null;if($errors.Count){$errors|ForEach-Object{$_.Message};exit 1};'PowerShell v3 parser PASS'";
  const parserResult=execFileSync(ps,['-NoLogo','-NoProfile','-NonInteractive','-Command',parser],{windowsHide:true,encoding:'utf8'}).trim();
  const terminal=scenario('Same-sample CIM identity plus exact lookup-missing and bounded fresh absence',null,true);
  assert.equal(isEvidencedTerminalDeparture(terminal.row,terminal.counters),true);assert.equal(terminal.row.privateBytes,null);
  scenario('Confirmed exited handle and corroborated same creation identity',r=>{r.status='exited-during-read';r.lookupStage='read-has-exited';r.exitObserved=true;r.exceptionType=null;r.exceptionBaseType=null;r.startUtc='2026-01-01T00:00:00.0000007Z';r.identity=`${r.pid}@${r.startUtc}`;r.terminalConfirmation={...r.terminalConfirmation,status:'confirmed-exited',lookupStage:'read-has-exited',exitObserved:true,startUtc:r.startUtc,exceptionType:null,exceptionBaseType:null};},true);
  scenario('Read-stage InvalidOperation plus fresh direct absence',r=>{r.status='exited-during-read';r.lookupStage='read-private-bytes';r.exceptionBaseType='System.InvalidOperationException';r.startUtc=creation;r.identity=`${r.pid}@${creation}`;},true);
  scenario('Live complete PID/start/CIM identity remains accounted',r=>{r.status='alive';r.startUtc=creation;r.identity=`${r.pid}@${creation}`;r.privateBytes=1;r.workingSetBytes=1;r.lookupStage='completed';r.exceptionType=null;r.exceptionBaseType=null;r.terminalConfirmation=null;},true);
  scenario('No CIM creation corroboration remains incomplete',r=>{r.creationTimeUtc=null;r.cimIdentity=null;},false);
  scenario('No CIM name/parent corroboration remains incomplete',r=>{r.name=null;r.parentPid=null;},false);
  scenario('Wrong primary lookup stage remains incomplete',r=>{r.lookupStage='read-private-bytes';},false);
  scenario('Missing post-read timestamp remains incomplete',r=>{r.readFinishedAtUtc=null;},false);
  scenario('Post-read timestamp before start remains incomplete',r=>{r.readFinishedAtUtc='2026-01-01T00:00:00.0000000Z';},false);
  scenario('No bounded fresh confirmation remains incomplete',r=>{r.terminalConfirmation=null;},false);
  scenario('Confirmation access denied remains incomplete',r=>{r.terminalConfirmation.status='denied';r.terminalConfirmation.exceptionBaseType='System.ComponentModel.Win32Exception';},false);
  scenario('Confirmation found live/reused PID remains incomplete',r=>{r.terminalConfirmation.status='alive-after-read';r.terminalConfirmation.startUtc='2026-01-01T00:00:01.0000000Z';},false);
  scenario('Confirmation wrong read stage remains incomplete',r=>{r.terminalConfirmation.lookupStage='read-start-time';},false);
  scenario('Confirmation preceding original read remains incomplete',r=>{r.terminalConfirmation.startedAtUtc='2026-01-01T00:00:00.0000000Z';},false);
  scenario('Primary denial cannot be relabeled terminal after later absence',r=>{r.status='denied';r.exceptionBaseType='System.ComponentModel.Win32Exception';},false);
  scenario('Primary unreadable cannot be relabeled terminal',r=>{r.status='unreadable';},false);
  scenario('Live unaccounted remains incomplete',r=>{r.status='unaccounted-alive';},false);
  scenario('Mismatched CIM PID identity remains incomplete',r=>{r.cimIdentity='54321@'+creation;},false);
  scenario('Future CIM creation remains incomplete',r=>{r.creationTimeUtc='2026-01-01T00:00:02.0000000Z';r.cimIdentity=`${r.pid}@${r.creationTimeUtc}`;},false);
  scenario('PID reuse/start mismatch cannot adopt old terminal identity',r=>{r.startUtc='2026-01-01T00:00:00.0000010Z';r.identity=`${r.pid}@${r.startUtc}`;},false);
  scenario('Alive PID reuse/CIM mismatch remains incomplete',r=>{r.status='alive';r.startUtc='2026-01-01T00:00:00.0000010Z';r.identity=`${r.pid}@${r.startUtc}`;r.privateBytes=1;r.workingSetBytes=1;},false);
  scenario('Live row missing counters remains incomplete',r=>{r.status='alive';r.startUtc=creation;r.identity=`${r.pid}@${creation}`;},false);
  scenario('Enumeration failure stays incomplete',null,false,{enumeration:false});
  scenario('CDP failure stays incomplete',null,false,{cdpError:'MOCK_CDP_FAILURE'});
  const unknown=classifyAccounting({counters:{...countersBase,currentOwnedPids:[99999],rows:[]},cdpProcesses:[{id:99999,type:'MOCK_UNKNOWN'}]});assert.equal(unknown.accountingComplete,false);checks.push({name:'CDP PID with no row remains incomplete',expectedAccountingComplete:false,actualAccountingComplete:false});
  scenario('Previously observed missing identity outside current set remains explicit post-close',r=>{r.creationTimeUtc=null;r.cimIdentity=null;r.startUtc=creation;r.identity=`${r.pid}@${creation}`;r.ownership=['previous-owned-identity'];r.terminalConfirmation=null;},true,{current:false,cdp:false});
  const shadow={...structuredClone(rowBase),ownership:['previous-owned-identity'],creationTimeUtc:null,cimIdentity:null,startUtc:creation,identity:`12345@${creation}`,terminalConfirmation:null};
  scenario('Same prior start identity is covered by the same evidenced current departure',null,true,{extraRows:[shadow]});
  scenario('Different/reused prior identity cannot borrow terminal evidence',null,false,{extraRows:[{...shadow,status:'identity-reused',startUtc:'2025-12-31T23:59:59.0000000Z'}]});
  scenario('Unknown no-CIM current candidate remains incomplete without CDP',r=>{r.creationTimeUtc=null;r.cimIdentity=null;},false,{cdp:false});
  scenario('Previously tracked denied identity remains incomplete after close',r=>{r.status='denied';r.creationTimeUtc=null;r.cimIdentity=null;r.startUtc=creation;r.identity=`${r.pid}@${creation}`;},false,{current:false,cdp:false});
  assert.equal(microsecondIdentityTime('2026-01-01T00:00:00.1234567Z'),'2026-01-01T00:00:00.123456Z');
  assert.equal(microsecondIdentityTime('not-a-time'),null);
  fs.writeFileSync(output,JSON.stringify({status:'PASS',kind:'SYNTHETIC_CLASSIFICATION_AND_IDENTITY_NEGATIVE_CHECKS_NOT_OS_MEMORY_OR_BROWSER',atUtc:new Date().toISOString(),parserResult,caseCount:checks.length,checks,noBrowserServerOrOsProcessProbeExecuted:true,noRawObservationReclassified:true},null,2)+'\n');
  console.log(`Offline v3 classification PASS: ${checks.length} positive/negative cases plus PowerShell parser; no browser/server/OS process probe.`);
}catch(error){fs.writeFileSync(output,JSON.stringify({status:'FAIL',kind:'SYNTHETIC_CLASSIFICATION_ONLY_NOT_OS_MEMORY_OR_BROWSER',atUtc:new Date().toISOString(),error:String(error),checks},null,2)+'\n');throw error;}
