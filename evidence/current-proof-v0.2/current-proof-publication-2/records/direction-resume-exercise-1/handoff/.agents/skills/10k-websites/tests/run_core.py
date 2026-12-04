"""Run dependency-free Python contracts separately from optional media tests."""
from pathlib import Path
import sys
import unittest


def cases(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from cases(item)
        else:
            yield item


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    suite = unittest.TestLoader().discover(str(root / 'tests'), pattern='test_*.py')
    optional_modules = {'test_frame_review', 'test_image_diff', 'test_media_existing'}
    selected = unittest.TestSuite(item for item in cases(suite) if item.__class__.__module__ not in optional_modules)
    result = unittest.TextTestRunner(verbosity=2).run(selected)
    sys.exit(0 if result.wasSuccessful() and not result.skipped else 1 if not result.wasSuccessful() else 2)
