#!/usr/bin/env python3
"""Extract bounded local frame-review evidence. Requires existing FFmpeg/ffprobe."""
import argparse
import hashlib
import json
import math
from fractions import Fraction
from pathlib import Path
import shutil
import subprocess
import sys


def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def run(args, timeout=90):
    result = subprocess.run(args, capture_output=True, text=True, timeout=timeout, shell=False)
    if result.returncode:
        raise ValueError(f'{Path(args[0]).name} failed: {result.stderr[-1500:]}')
    return result.stdout


def review(source, output, frames=12, width=640, half_speed=False):
    source, output = Path(source).resolve(), Path(output).resolve()
    if not source.is_file():
        raise ValueError('Source must be an existing local video file')
    if not 2 <= frames <= 48 or not 64 <= width <= 1920:
        raise ValueError('frames must be 2..48; width must be 64..1920')
    ffmpeg, ffprobe = shutil.which('ffmpeg'), shutil.which('ffprobe')
    if not ffmpeg or not ffprobe:
        raise ValueError('Existing ffmpeg and ffprobe are required; no tools were installed')
    data = json.loads(run([ffprobe, '-v', 'error', '-show_format', '-show_streams', '-of', 'json', str(source)]))
    videos = [s for s in data.get('streams', []) if s.get('codec_type') == 'video']
    if not videos:
        raise ValueError('No video stream found')
    stream = videos[0]
    duration = float(stream.get('duration') or data.get('format', {}).get('duration', 0))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError('A finite positive video duration is required')
    # Never overwrite accepted evidence or source media.
    output.mkdir(parents=True, exist_ok=False)
    evidence = {'schema_version': 1, 'source_sha256': digest(source), 'source_name': source.name,
                'duration_seconds': duration, 'stream': {k: stream.get(k) for k in
                ('codec_name', 'width', 'height', 'avg_frame_rate', 'r_frame_rate')},
                'frames': [], 'semantic_continuity': 'NOT_REVIEWED',
                'limitation': 'Requested timestamps are extraction targets, not verified presentation timestamps. Review full playback as well.'}
    try:
        # Stay just before EOF. Inspect interior samples as well as endpoints.
        try:
            fps = float(Fraction(stream.get('avg_frame_rate', '0/1')))
        except (ValueError, ZeroDivisionError):
            fps = 0
        # A target after the final frame's timestamp can produce no image even
        # though it is before container EOF, especially for low-frame-rate clips.
        final_frame_margin = 1 / fps if math.isfinite(fps) and fps > 0 else min(0.25, duration / 10)
        end = max(0, duration - final_frame_margin)
        for index in range(frames):
            seconds = end * index / (frames - 1)
            name = f'frame-{index:03d}.png'
            run([ffmpeg, '-nostdin', '-v', 'error', '-ss', f'{seconds:.6f}', '-i', str(source),
                 '-map', '0:v:0', '-frames:v', '1', '-vf', f'scale={width}:-2', str(output / name)])
            if not (output / name).is_file():
                raise ValueError(f'No frame extracted at {seconds}')
            evidence['frames'].append({'file': name, 'requested_seconds': seconds, 'sha256': digest(output / name)})
        # Tile the already extracted frames; no interpolation hides discontinuities.
        columns = min(4, frames)
        rows = math.ceil(frames / columns)
        run([ffmpeg, '-nostdin', '-v', 'error', '-framerate', '1', '-i', str(output / 'frame-%03d.png'),
             '-vf', f'tile={columns}x{rows}', '-frames:v', '1', str(output / 'contact-sheet.png')])
        evidence['contact_sheet'] = {'file': 'contact-sheet.png', 'sha256': digest(output / 'contact-sheet.png')}
        if half_speed:
            run([ffmpeg, '-nostdin', '-v', 'error', '-i', str(source), '-map', '0:v:0',
                 '-vf', 'setpts=2*PTS', '-an', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p',
                 str(output / 'half-speed-silent.mp4')], timeout=300)
            evidence['half_speed'] = {'file': 'half-speed-silent.mp4', 'audio': 'omitted',
                                      'sha256': digest(output / 'half-speed-silent.mp4')}
        evidence['status'] = 'EXTRACTED'
    except Exception as error:
        evidence['status'] = 'INCOMPLETE'
        evidence['error'] = str(error)
        (output / 'review.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        raise
    (output / 'review.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
    return evidence


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source')
    parser.add_argument('--out', required=True)
    parser.add_argument('--frames', type=int, default=12)
    parser.add_argument('--width', type=int, default=640)
    parser.add_argument('--half-speed', action='store_true')
    args = parser.parse_args()
    try:
        result = review(args.source, args.out, args.frames, args.width, args.half_speed)
        print(json.dumps(result, indent=2))
        return 0
    except (ValueError, OSError, subprocess.SubprocessError, json.JSONDecodeError) as error:
        print(json.dumps({'status': 'INCONCLUSIVE', 'error': str(error)}))
        return 2


if __name__ == '__main__':
    sys.exit(main())
