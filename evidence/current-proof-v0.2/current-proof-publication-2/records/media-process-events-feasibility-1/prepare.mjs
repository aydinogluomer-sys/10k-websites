import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(dir,'preparation.json');
if(fs.existsSync(output))throw new Error('Preserve prospective single-probe preparation');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const powershell='C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
const mof='C:/Windows/System32/wbem/krnlprov.mof';
const paths=['METHOD.md','probe.ps1','child.mjs','prepare.mjs'].map(v=>path.join(dir,v)).concat([process.execPath,powershell,mof]);
const probe=path.join(dir,'probe.ps1').replaceAll("'","''");
const parse="$tokens=$null;$errors=$null;[System.Management.Automation.Language.Parser]::ParseFile('"+probe+"',[ref]$tokens,[ref]$errors)|Out-Null;if($errors.Count){$errors|ForEach-Object{$_.Message};exit 1};Get-Command Register-CimIndicationEvent|ForEach-Object{if(-not $_.Parameters.ContainsKey('OperationTimeoutSec')){throw 'Required bounded local event registration parameter unavailable'}};'Syntax and local command prerequisite PASS'";
const prerequisite=execFileSync(powershell,['-NoLogo','-NoProfile','-NonInteractive','-Command',parse],{windowsHide:true,encoding:'utf8'}).trim();
const receipt={schemaVersion:1,preparedAtUtc:new Date().toISOString(),scope:'One process-event capability probe; not a browser/memory measurement',nodeExecutable:process.execPath,nodeVersion:process.version,powershell,prerequisite,
  fixedBounds:{registrationTimeoutSec:5,readyHoldMs:500,childRequestedExitDelayMs:200,childMustExitBeforeMs:1000,childWaitTimeoutMs:3000,drainTimeoutMs:10000,postPairQuietDrainMs:500,maximumReceiptDelayMs:3000,expectedExitCode:17,maximumControlledChildren:1,maximumProbes:1},
  inputs:paths.map(p=>({path:p,bytes:fs.statSync(p).size,sha256:hash(p)})),
  boundary:'Temporary local owned-parent-filtered events only; no privilege/policy/UAC/service/registry/permanent-consumer change; no second attempt/alternate route; no browser/server/model/network/Git/install',
  noEventSubscriptionOrControlledChildStartedDuringPreparation:true};
fs.writeFileSync(output,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({prepared:output,sha256:hash(output),prerequisite,noEventSubscriptionOrControlledChildStarted:true}));
