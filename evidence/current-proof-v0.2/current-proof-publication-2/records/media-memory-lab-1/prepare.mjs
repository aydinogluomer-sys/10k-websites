import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { lab, inputs, identities, hash, chrome, powershell, playwrightDir, writeJson } from './common.mjs';
const target = path.join(lab, 'preparation.json');
if (fs.existsSync(target)) throw new Error('Preparation exists; preserve it rather than silently replacing prospective identities');
const source = inputs();
const implementation = Object.fromEntries(['budget.json','METHOD.md','collector.ps1','fixture.html','fixture.mjs','common.mjs','prepare.mjs','run.mjs','report.mjs','offline-check.mjs'].map(p => [p, path.join(lab,p)]));
const packagePath = path.join(playwrightDir, 'package.json');
const protocolPath = path.join(path.dirname(playwrightDir), 'playwright-core/types/protocol.d.ts');
const chromeVersion = execFileSync(powershell, ['-NoLogo','-NoProfile','-NonInteractive','-Command', "[Diagnostics.FileVersionInfo]::GetVersionInfo('<external-runtime:chrome>/chrome.exe').ProductVersion"], { windowsHide:true, encoding:'utf8' }).trim();
writeJson(target, {
  schemaVersion: 1, preparedAtUtc: new Date().toISOString(), state: 'PROSPECTIVE_NOT_MEASURED',
  source: identities(source), implementation: identities(implementation),
  environment: { platform: process.platform, arch:process.arch, nodeVersion:process.version, nodeExecutable:process.execPath, nodeSha256:hash(process.execPath),
    chromeExecutable:chrome, chromeVersion, chromeSha256:hash(chrome),
    playwrightVersion:JSON.parse(fs.readFileSync(packagePath)).version, playwrightPackage: {path:packagePath,sha256:hash(packagePath)},
    protocolTypes:{path:protocolPath,sha256:hash(protocolPath)}, powershell },
  launch: { headless:true, viewport:{width:1280,height:960}, deviceScaleFactor:1, profile:'isolated Playwright profile under lab/tmp', args:[],
    note:'Playwright default Chromium launch arguments will be recorded from the owned root process only if available without unrelated command lines; launch options and browser.getVersion are authoritative recorded environment.' },
  budget:JSON.parse(fs.readFileSync(path.join(lab,'budget.json'))),
  expectedGeometry:{rotor:{width:960,height:720},delivery:{width:640,height:480}},
  derivativeDiscovery:{operationPath:source.operation,operationCommand:'delivery',operationOutput:JSON.parse(fs.readFileSync(source.operation)).commands.find(v=>v.name==='delivery').argv_view.at(-1),registryPath:source.registry},
});
console.log('Prepared source, implementation, browser/runtime identities and fixed prospective budget; no browser/server started.');
