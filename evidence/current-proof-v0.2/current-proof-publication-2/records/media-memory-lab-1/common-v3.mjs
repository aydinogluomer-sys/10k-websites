import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import readline from 'node:readline';
export const lab = path.dirname(fileURLToPath(import.meta.url));
export const remediation = path.dirname(lab);
export const repo = path.join(path.dirname(remediation), 'github-push', '10k-websites');
export const node22 = path.join(remediation, 'runtimes', 'node22', 'node.exe');
export const playwrightDir = '<external-runtime:user-home>/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright';
export const chrome = '<external-runtime:chrome>/chrome.exe';
export const powershell = 'C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
export const hash = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
export const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function inputs() {
  const mediaDir = path.join(remediation, 'existing-media-1');
  const operation = JSON.parse(fs.readFileSync(path.join(mediaDir, 'operation.json')));
  const registry = JSON.parse(fs.readFileSync(path.join(mediaDir, 'assets.json')));
  const deliveryOperation = operation.commands.find(v => v.name === 'delivery');
  const operationOutput = deliveryOperation.argv_view.at(-1);
  if (!operationOutput.startsWith('{output}\\')) throw new Error('Delivery command output is not an owned relative output');
  const discoveredName = operationOutput.slice('{output}\\'.length);
  const delivery = registry.assets.find(v => v.id === 'delivery');
  if (delivery.path !== discoveredName || path.basename(delivery.path) !== delivery.path) throw new Error('Operation and registry derivative paths disagree');
  const result = {
    runtime: path.join(repo, 'assets/runtime/scroll-video.mjs'),
    runtimeApi: path.join(repo, 'references/runtime-api.md'),
    motion: path.join(repo, 'references/motion.md'),
    rotor: path.join(repo, 'examples/showcases/cinematic/rotor.mp4'),
    fallback: path.join(repo, 'examples/showcases/cinematic/rotor.svg'),
    delivery: path.join(mediaDir, delivery.path),
    operation: path.join(mediaDir, 'operation.json'), registry: path.join(mediaDir, 'assets.json'),
  };
  if (hash(result.rotor) !== operation.source_sha256 || operation.source_sha256 !== '6f52513f7c78fe8c68967ccdbd8a96ed1cb18d0d0ebe501731323df3bf7d3f9c') throw new Error('Owned original source identity differs');
  if (hash(result.delivery) !== operation.delivery_sha256 || delivery.sha256 !== operation.delivery_sha256) throw new Error('Owned delivery identity differs');
  return result;
}
export function identities(paths) { return Object.fromEntries(Object.entries(paths).map(([k,p]) => [k, { path: p, bytes: fs.statSync(p).size, sha256: hash(p) }])); }
export class Bridge {
  constructor() {
    this.sequence = 0; this.pending = new Map(); this.stderr = '';
    this.child = spawn(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(lab, 'collector-v3.ps1')], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stderr.on('data', d => { this.stderr += d.toString(); });
    readline.createInterface({ input: this.child.stdout }).on('line', line => {
      try { const value = JSON.parse(line); const pending = this.pending.get(value.id); if (pending) { clearTimeout(pending.timer); this.pending.delete(value.id); pending.resolve(value); } }
      catch (error) { this.fail(error); }
    });
    this.child.on('error', error => this.fail(error));
    this.child.on('exit', code => { this.exitCode = code; this.fail(new Error(`Collector exited ${code}: ${this.stderr}`)); });
  }
  fail(error) { for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(error); } this.pending.clear(); }
  request(value) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`Collector request ${id} timed out`)); }, 15000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(JSON.stringify({ id, ...value }) + '\n');
    });
  }
  async close() { if (this.exitCode !== undefined) return; await this.request({ op: 'quit' }); this.child.stdin.end(); }
}
