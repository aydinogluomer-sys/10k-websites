import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('score_activation', Path(__file__).parents[1] / 'scripts/score_activation.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class RoutingScoreTests(unittest.TestCase):
    def setUp(self):
        self.data = {'cases': [{'id': 'p', 'expected': 'positive'}, {'id': 'n', 'expected': 'negative'},
                               {'id': 'a', 'expected': 'ambiguous'}]}
        self.observed = {'evidence_class': 'synthetic', 'decisions': [
            {'id': 'p', 'decision': 'activate', 'reason': 'website'},
            {'id': 'n', 'decision': 'inactive', 'reason': 'backend'},
            {'id': 'a', 'decision': 'investigate', 'reason': 'unknown surface'}]}

    def test_correct_decisions(self):
        self.assertEqual(module.score(self.data, self.observed)['status'], 'PASS')

    def test_false_activation_and_miss_are_visible(self):
        self.observed['decisions'][0]['decision'] = 'inactive'
        self.observed['decisions'][1]['decision'] = 'activate'
        report = module.score(self.data, self.observed)
        self.assertEqual(report['confusion']['fp'], 1)
        self.assertEqual(report['confusion']['fn'], 1)
        self.assertEqual(report['status'], 'FAIL')

    def test_omitted_decision_is_not_counted_as_success(self):
        self.observed['decisions'].pop()
        with self.assertRaises(ValueError):
            module.score(self.data, self.observed)

    def test_duplicate_decision_rejected(self):
        self.observed['decisions'].append(self.observed['decisions'][0])
        with self.assertRaises(ValueError):
            module.score(self.data, self.observed)

    def test_ambiguity_not_silently_activated(self):
        self.observed['decisions'][2]['decision'] = 'activate'
        self.assertEqual(module.score(self.data, self.observed)['ambiguity']['correct'], 0)

    def test_investigated_negative_is_not_false_activation(self):
        self.observed['decisions'][1]['decision'] = 'investigate'
        report = module.score(self.data, self.observed)
        self.assertEqual(report['confusion']['fp'], 0)
        self.assertEqual(report['unresolved_negative'], 1)
        self.assertEqual(report['status'], 'FAIL')


if __name__ == '__main__':
    unittest.main()
