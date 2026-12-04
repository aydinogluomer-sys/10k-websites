import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('contrast', Path(__file__).parents[1] / 'scripts/contrast.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ContrastTests(unittest.TestCase):
    def test_known_black_white_and_short_hex(self):
        self.assertAlmostEqual(module.evaluate('#000', '#fff')['ratio'], 21)
        self.assertEqual(module.evaluate('#fff', '#FFFFFF')['status'], 'FAIL')

    def test_normal_and_large_are_not_one_heuristic(self):
        self.assertEqual(module.evaluate('#7b7b7b', '#fff')['status'], 'FAIL')
        self.assertEqual(module.evaluate('#7b7b7b', '#fff', 'large')['status'], 'PASS')
        self.assertGreater(module.evaluate('#7b7b7b', '#fff')['ratio'], 3.5)

    def test_invalid_alpha_or_gradient_not_silently_assumed(self):
        for value in ['#fff0', 'transparent', 'rgb(0,0,0)', 'linear-gradient(black,white)']:
            with self.assertRaises(ValueError):
                module.evaluate(value, '#fff')


if __name__ == '__main__':
    unittest.main()
