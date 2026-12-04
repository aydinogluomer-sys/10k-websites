#!/usr/bin/env python3
"""Derive reviewable delivery media from one authorized local video; never a provider."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time
from quality import assets_contract


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def derive(source, output, rights, expected_sha256=None):
    source, output = Path(source).resolve(strict=True), Path(output).absolute()
    if not source.is_file() or source.suffix.lower() not in {'.mp4', '.webm', '.mov', '.m4v'}:
        raise ValueError('One existing local video file required')
    if not rights.strip():
        raise ValueError('Record current rights/source basis; this string is not permission authentication')
    source_hash = sha(source)
    if expected_sha256 and source_hash != expected_sha256:
        raise ValueError('Source identity mismatch; no output created')
    if output == source or output.is_relative_to(source.parent) and output == source.parent:
        raise ValueError('Use a separate new output directory')
    ffmpeg, ffprobe = shutil.which('ffmpeg'), shutil.which('ffprobe')
    if not ffmpeg or not ffprobe:
        raise ValueError('Existing FFmpeg and ffprobe required; no installation performed')
    output.mkdir(parents=True, exist_ok=False)
    start = time.monotonic()
    receipt = {'schema_version': 1, 'status': 'STARTED', 'created_at_utc': datetime.now(timezone.utc).isoformat(),
               'kind': 'EXISTING_AUTHORIZED_MEDIA', 'source_sha256': source_hash,
               'declared_rights': rights, 'provider_called': False,
               'provider_job_id': None, 'provider_charge': 'NOT_APPLICABLE_NO_PROVIDER_OPERATION',
               'historical_provider_outcome': 'NOT_RECONCILED_BY_LOCAL_PROCESSING', 'commands': []}
    dump(output / 'operation.json', receipt)
    try:
        def run(name, args):
            tick = time.monotonic()
            result = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120)
            log = result.stdout + b'\n' + result.stderr
            (output / (name + '.log')).write_bytes(log)
            receipt['commands'].append({'name': name, 'exit_code': result.returncode,
                'seconds': time.monotonic() - tick, 'log_sha256': hashlib.sha256(log).hexdigest(),
                'argv_view': [Path(args[0]).name, *[str(value).replace(str(source), '{source}').replace(str(output), '{output}') for value in args[1:]]]})
            if result.returncode:
                raise ValueError(name + ' failed; original source untouched')
            return result.stdout
        def probe(name, filename):
            data = json.loads(run(name, [ffprobe, '-v', 'error', '-protocol_whitelist', 'file,pipe', '-select_streams', 'v:0', '-show_entries',
                                      'stream=width,height,codec_name:format=duration,format_name', '-of', 'json', str(filename)]))
            stream = data.get('streams', [None])[0]
            if not stream or not 0 < stream['width'] <= 16384 or not 0 < stream['height'] <= 16384:
                raise ValueError('Valid bounded video dimensions required')
            return data
        initial = probe('source-probe', source)
        # Copy the exact master to this isolated operation folder; no accepted source is overwritten.
        master = output / ('master' + source.suffix.lower())
        shutil.copyfile(source, master)
        run('delivery', [ffmpeg, '-hide_banner', '-loglevel', 'error', '-n', '-protocol_whitelist', 'file,pipe', '-i', str(master),
                        '-vf', 'scale=min(640\\,iw):-2', '-an', '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast',
                        '-crf', '20', '-g', '30', '-movflags', '+faststart', str(output / 'delivery.mp4')])
        delivery = probe('delivery-probe', output / 'delivery.mp4')
        run('decode', [ffmpeg, '-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file,pipe', '-i',
                       str(output / 'delivery.mp4'), '-f', 'null', '-'])
        run('review-frames', [ffmpeg, '-hide_banner', '-loglevel', 'error', '-n', '-i', str(output / 'delivery.mp4'),
                             '-vf', 'fps=1,scale=320:-2,tile=4x1', '-frames:v', '1', str(output / 'contact-sheet.png')])
        def asset(identifier, file, info, parents):
            stream = info['streams'][0]
            return {'id': identifier, 'path': file.name, 'sha256': sha(file), 'media_type': 'video',
                    'width': stream['width'], 'height': stream['height'], 'parents': parents,
                    'provenance': {'source': 'current-task authorized local video', 'rights': rights},
                    'status': 'proposed', 'continuity': {'status': 'UNREVIEWED_SEMANTIC_IDENTITY'}}
        registry = assets_contract({'schema_version': 1, 'assets': [asset('master', master, initial, []),
                    asset('delivery', output / 'delivery.mp4', delivery, ['master'])]})
        dump(output / 'assets.json', registry)
        if sha(source) != source_hash or sha(master) != source_hash:
            raise ValueError('Source changed during processing; derived outputs are unverified')
        receipt.update({'status': 'PROCESSED_REQUIRES_SEMANTIC_REVIEW', 'source_unchanged': True,
                        'delivery_sha256': sha(output / 'delivery.mp4'), 'delivery_bytes': (output / 'delivery.mp4').stat().st_size,
                        'contact_sheet_sha256': sha(output / 'contact-sheet.png'), 'elapsed_seconds': time.monotonic() - start,
                        'limits': ['Actual local integrity/decode/derivative proof; semantic identity needs frame/time review',
                                   'No live provider, cost receipt, physical-device or browser seek-performance proof']})
    except (OSError, ValueError, KeyError, IndexError, subprocess.TimeoutExpired) as error:
        try:
            unchanged = source.is_file() and sha(source) == source_hash
        except OSError:
            unchanged = False
        receipt.update({'status': 'FAILED', 'error': str(error), 'source_unchanged': unchanged,
                        'elapsed_seconds': time.monotonic() - start})
    dump(output / 'operation.json', receipt)
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--rights', required=True)
    parser.add_argument('--expected-sha256')
    args = parser.parse_args()
    try:
        result = derive(args.source, args.out, args.rights, args.expected_sha256)
        print(json.dumps(result, indent=2))
        return 0 if result['status'] == 'PROCESSED_REQUIRES_SEMANTIC_REVIEW' else 1
    except (OSError, ValueError) as error:
        print(json.dumps({'status': 'NOT_RUN', 'error': str(error)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
