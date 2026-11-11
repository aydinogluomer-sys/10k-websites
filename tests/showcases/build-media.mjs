// Rebuild the original authored-vector film; no remote media or generation service.
// SHARP_MODULE may point to an already installed sharp module; FFMPEG_EXECUTABLE is optional.
import { readFile,writeFile,mkdtemp } from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';import os from 'node:os';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url),sharp=require(process.env.SHARP_MODULE||'sharp');
const root=fileURLToPath(new URL('../../',import.meta.url)),out=path.join(root,'examples/showcases/cinematic');
const source=await readFile(path.join(out,'rotor.svg'),'utf8'),frames=await mkdtemp(path.join(os.tmpdir(),'axis-original-frames-'));
for(let frame=0;frame<49;frame++){const angle=-24+12*Math.sin(frame/48*Math.PI*2);const svg=source.replace('rotate(-24)',`rotate(${angle})`);await sharp(Buffer.from(svg)).flatten({background:'#20251f'}).png().toFile(path.join(frames,`${String(frame).padStart(3,'0')}.png`));}
const result=spawnSync(process.env.FFMPEG_EXECUTABLE||'ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','12','-i',path.join(frames,'%03d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','24','-g','1','-movflags','+faststart',path.join(out,'rotor.mp4')],{encoding:'utf8'});
if(result.status!==0)throw Error(result.stderr||'FFmpeg failed');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
await writeFile(path.join(out,'media-build.json'),JSON.stringify({kind:'authored-vector-film',source:'rotor.svg',sourceSha256:sha256(Buffer.from(source)),film:'rotor.mp4',filmSha256:sha256(await readFile(path.join(out,'rotor.mp4'))),frames:49,fps:12,seconds:49/12,width:960,height:720,keyframeInterval:1,transform:'pure deterministic rotation; all six bolt locations and central aperture unchanged',externalMedia:false,temporaryFrames:'Excluded from portable metadata; local scratch path appears only in command output',limits:'Original design illustration; not filmed hardware, AI production output or a physical-device performance test.'},null,2)+'\n');
console.log(JSON.stringify({film:'examples/showcases/cinematic/rotor.mp4',frames:49,temporaryFrames:frames}));
