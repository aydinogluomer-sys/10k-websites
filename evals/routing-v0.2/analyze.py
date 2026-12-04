#!/usr/bin/env python3
"""Offline observed-routing join. Oracle never enters an implementer project."""
import argparse
from collections import Counter
from pathlib import Path
import sys

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'evals/repeated-v0.2/scripts'))
from common import GateError, digest, dump, load, utc


def analyze(work, out):
    freeze = load(work / 'freeze.private.json')
    registration = load(work / 'registration.private.json')
    if digest(work / 'registration.private.json') != freeze['registration_sha256']:
        raise GateError('Unsealing map does not match frozen registration')
    oracle = {c['id']: c for c in load(work / 'frozen/routing/oracle.private.json')['cases']}
    prompts = {c['id']: c for c in load(work / 'frozen/routing/prompts.json')['cases']}
    if digest(work / 'frozen/routing/oracle.private.json') != freeze['sources']['routing']['files']['oracle.private.json']:
        raise GateError('Oracle drift')
    rows = []
    for run in registration['routing']:
        result_file = work / 'raw/routing' / run['label'] / 'result.private.json'
        result = load(result_file) if result_file.exists() else {}
        decision = (result.get('decision') or {}).get('decision')
        expected = oracle[run['case_id']]
        observed = result.get('normal_exit') and decision in ('activate', 'inactive', 'investigate')
        rows.append({'label': run['label'], 'case_id': run['case_id'], 'version': run['version'],
                     'language': prompts[run['case_id']]['language'], 'stratum': expected['stratum'],
                     'observation': 'OBSERVED' if observed else 'MISSING_OR_INCONCLUSIVE',
                     'decision': decision, 'reason': (result.get('decision') or {}).get('reason'),
                     'mechanically_admissible': decision in expected['admissible_decisions'] if observed else None,
                     'ambiguity_reason_review': 'REQUIRED' if expected['stratum'] == 'ambiguous' and observed else None,
                     'body_read_observed': result.get('body_read_observed'),
                     'full_body_output_observed': result.get('full_body_output_observed'),
                     'elapsed_seconds': result.get('elapsed_seconds'), 'usage': result.get('usage'),
                     'normal_exit': result.get('normal_exit'), 'timed_out': result.get('timed_out'),
                     'quota_rejected': result.get('quota_rejected'),
                     'raw_result_sha256': digest(result_file) if result_file.exists() else None})
    summaries = {}
    for version in ('baseline', 'candidate'):
        chosen = [r for r in rows if r['version'] == version]
        observed = [r for r in chosen if r['observation'] == 'OBSERVED']
        positives = [r for r in observed if r['stratum'] in ('explicit_positive', 'implicit_positive')]
        negatives = [r for r in observed if r['stratum'] == 'negative']
        summaries[version] = {
            'planned': 16, 'observed': len(observed), 'missing_or_inconclusive': 16 - len(observed),
            'mechanically_admissible': sum(r['mechanically_admissible'] for r in observed),
            'clear_positive_observed': len(positives),
            'false_negatives_among_observed_clear_positives': sum(r['decision'] != 'activate' for r in positives),
            'clear_negative_observed': len(negatives),
            'false_activations_among_observed_clear_negatives': sum(r['decision'] == 'activate' for r in negatives),
            'body_reads_observed_on_clear_negatives': sum(bool(r['body_read_observed']) for r in negatives),
            'full_body_outputs_observed_on_clear_negatives': sum(bool(r['full_body_output_observed']) for r in negatives),
            'ambiguity_decisions': dict(Counter(r['decision'] for r in observed if r['stratum'] == 'ambiguous')),
            'cost_usd': None,
        }
    paired = []
    for case_id in oracle:
        pair = {r['version']: r for r in rows if r['case_id'] == case_id}
        both = all(pair[v]['observation'] == 'OBSERVED' for v in ('baseline', 'candidate'))
        paired.append({'case_id': case_id, 'both_observed': both,
                       'decision_pair': {v: pair[v]['decision'] for v in pair},
                       'elapsed_seconds_candidate_minus_baseline': pair['candidate']['elapsed_seconds'] - pair['baseline']['elapsed_seconds'] if both else None,
                       'token_fields': {v: pair[v]['usage'] for v in pair},
                       'interpretation': 'Descriptive paired difference, cache and host conditions may differ'})
    dump(out, {'generated_at_utc': utc(), 'source_freeze_sha256': digest(work / 'freeze.private.json'),
               'summary': summaries, 'rows': rows, 'pairs': paired,
               'limitations': ['16 paired convenience holdouts do not establish population accuracy.',
                              'Ambiguous-case reasons require independent adjudication under the fixed oracle.',
                              'Unobserved body reading is not proof that no body was read.',
                              'Visible subscription tokens are not a measured dollar cost.']}, exclusive=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    analyze(args.work.resolve(), args.out.resolve())
