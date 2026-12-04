#!/usr/bin/env python3
"""WCAG contrast for declared opaque sRGB hex pairs; not a page accessibility audit."""
import argparse
import json
import re
import sys


def luminance(color):
    if not isinstance(color, str) or not re.fullmatch(r'#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?', color):
        raise ValueError('Use opaque #RGB or #RRGGBB colors; composite/transient backgrounds need separate sampling')
    value = color[1:]
    if len(value) == 3:
        value = ''.join(c * 2 for c in value)
    channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return sum(c * weight for c, weight in zip(linear, (.2126, .7152, .0722)))


def evaluate(foreground, background, kind='normal'):
    if kind not in ('normal', 'large', 'nontext'):
        raise ValueError('kind must be normal, large or nontext')
    before, after = sorted((luminance(foreground), luminance(background)))
    ratio = (after + .05) / (before + .05)
    threshold = 4.5 if kind == 'normal' else 3.0
    return {'status': 'PASS' if ratio >= threshold else 'FAIL', 'ratio': ratio,
            'required_ratio': threshold, 'kind': kind,
            'limitation': 'Opaque color-pair calculation only. The caller must establish qualifying text size/weight or non-text applicability and actual rendered colors. No WCAG conformance certification.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('foreground')
    parser.add_argument('background')
    parser.add_argument('--kind', choices=('normal', 'large', 'nontext'), default='normal')
    args = parser.parse_args()
    try:
        result = evaluate(args.foreground, args.background, args.kind)
        print(json.dumps(result, indent=2))
        return 0 if result['status'] == 'PASS' else 1
    except ValueError as error:
        print(json.dumps({'status': 'INCONCLUSIVE', 'error': str(error)}))
        return 2


if __name__ == '__main__':
    sys.exit(main())
