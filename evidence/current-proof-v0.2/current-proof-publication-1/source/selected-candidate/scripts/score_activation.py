#!/usr/bin/env python3
"""Score externally observed routing decisions; does not invoke a model."""
import argparse
import json
from pathlib import Path
import sys


def score(dataset, observed):
    cases = dataset['cases']
    expected = {case['id']: case for case in cases}
    if len(expected) != len(cases):
        raise ValueError('Duplicate case IDs')
    decisions = observed['decisions']
    actual = {row['id']: row for row in decisions}
    if len(actual) != len(decisions) or set(actual) != set(expected):
        raise ValueError('Decision IDs must cover the dataset exactly once')
    tp = fp = fn = tn = ambiguous_ok = ambiguous_total = unresolved_negative = 0
    failures = []
    for key, case in expected.items():
        row = actual[key]
        decision = row.get('decision')
        if decision not in ('activate', 'inactive', 'investigate') or not str(row.get('reason', '')).strip():
            raise ValueError(f'{key}: valid decision and nonempty reason required')
        label = case['expected']
        if label == 'ambiguous':
            ambiguous_total += 1
            ok = decision == 'investigate'
            ambiguous_ok += int(ok)
        elif label == 'positive':
            ok = decision == 'activate'
            tp += int(ok)
            fn += int(not ok)
        elif label == 'negative':
            ok = decision == 'inactive'
            tn += int(ok)
            fp += int(decision == 'activate')
            unresolved_negative += int(decision == 'investigate')
        else:
            raise ValueError('Unknown expected label')
        if not ok:
            failures.append({'id': key, 'expected': label, 'observed': decision})
    return {'status': 'PASS' if not failures else 'FAIL', 'total': len(cases),
            'precision': tp / (tp + fp) if tp + fp else None,
            'recall': tp / (tp + fn) if tp + fn else None,
            'confusion': {'tp': tp, 'fp': fp, 'fn': fn, 'tn': tn},
            'unresolved_negative': unresolved_negative,
            'ambiguity': {'correct': ambiguous_ok, 'total': ambiguous_total},
            'failures': failures, 'evidence_class': observed.get('evidence_class', 'UNSPECIFIED'),
            'limitation': 'Scoring recorded decisions is not evidence that installed Codex skill discovery ran. Investigated negative cases are unresolved, not false activations.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dataset')
    parser.add_argument('observed')
    args = parser.parse_args()
    try:
        report = score(json.loads(Path(args.dataset).read_text(encoding='utf-8')),
                       json.loads(Path(args.observed).read_text(encoding='utf-8')))
        print(json.dumps(report, indent=2))
        return 0 if report['status'] == 'PASS' else 1
    except (KeyError, TypeError, ValueError, OSError) as error:
        print(json.dumps({'status': 'INCONCLUSIVE', 'error': str(error)}))
        return 2


if __name__ == '__main__':
    sys.exit(main())
