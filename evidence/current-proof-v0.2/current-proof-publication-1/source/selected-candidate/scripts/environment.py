#!/usr/bin/env python3
"""Discover existing optional tools without installing or launching a browser."""
import argparse
import importlib.util
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys


def version(command):
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=15)
        text = (result.stdout or result.stderr).strip().splitlines()
        return text[0] if result.returncode == 0 and text else None
    except (OSError, subprocess.TimeoutExpired):
        return None


def discover(node=None, playwright=None, executable=None):
    node = node or shutil.which('node')
    node_version = version([node, '--version']) if node else None
    node_major = re.match(r'^v(\d+)\.', node_version or '')
    node_supported = bool(node_major and int(node_major.group(1)) >= 22)
    playwright = playwright or os.environ.get('PLAYWRIGHT_PACKAGE')
    if playwright:
        playwright = str(Path(playwright).resolve())
    elif node:
        try:
            found = subprocess.run([node, '-e', 'try {console.log(require.resolve("playwright/package.json"))} catch {process.exit(2)}'],
                                   capture_output=True, text=True, timeout=15)
            if found.returncode == 0:
                playwright = str(Path(found.stdout.strip()).parent)
        except (OSError, subprocess.TimeoutExpired):
            pass
    package = Path(playwright) / 'package.json' if playwright else None
    playwright_version = None
    if package and package.is_file():
        try:
            data = json.loads(package.read_text(encoding='utf-8'))
            if data.get('name') in ('playwright', 'playwright-core'):
                playwright_version = data.get('version')
        except (OSError, ValueError):
            pass
    executable = executable or os.environ.get('BROWSER_EXECUTABLE')
    browser_path = Path(executable).resolve() if executable else None
    browser_found = bool(browser_path and browser_path.is_file())
    ffmpeg, ffprobe = shutil.which('ffmpeg'), shutil.which('ffprobe')
    return {
        'schema_version': 1, 'discovery_only': True, 'automatic_installation': False,
        'python': {'available': sys.version_info >= (3, 12), 'version': sys.version.split()[0], 'minimum': '3.12'},
        'node': {'available': node_supported, 'version': node_version, 'path': node, 'minimum': '22'},
        'pillow': {'available': importlib.util.find_spec('PIL') is not None, 'optional_for': 'PNG and media extraction'},
        'jsonschema': {'available': importlib.util.find_spec('jsonschema') is not None, 'optional_for': 'maintainer schema parity tests'},
        'ffmpeg': {'available': bool(ffmpeg and ffprobe), 'ffmpeg': ffmpeg, 'ffprobe': ffprobe,
                   'version': version([ffmpeg, '-version']) if ffmpeg else None},
        'browser': {'available': bool(node_supported and playwright_version and browser_found),
                    'status': 'DISCOVERED_NOT_LAUNCHED' if node_supported and playwright_version and browser_found else 'UNAVAILABLE',
                    'playwright': playwright, 'playwright_version': playwright_version,
                    'executable': str(browser_path) if browser_path else None,
                    'reason': 'Pass installed --playwright and --executable paths; discovery is not a rendering test'},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--node')
    parser.add_argument('--playwright')
    parser.add_argument('--executable')
    args = parser.parse_args()
    print(json.dumps(discover(args.node, args.playwright, args.executable), indent=2))


if __name__ == '__main__':
    main()
