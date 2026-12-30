import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from summary_counts import unit_summary


class SummaryCountsTests(unittest.TestCase):
    def test_missing_can_overlap_multiple_exclusion_reasons(self):
        rows = [[10, 0], [20, 1], [None, 3], [None, 0]]
        self.assertEqual(unit_summary(rows, 0, 1, 3), {
            "total": 4, "included": 1, "excluded": 2, "missing": 2,
            "reasons": {"1": 2, "2": 1},
        })

    def test_nonpositive_prices_are_unusable_when_requested(self):
        rows = [[0, 0], [None, 0], [3, 0]]
        self.assertEqual(unit_summary(rows, 0, 1, 1, positive_only=True)["included"], 1)
        self.assertEqual(unit_summary(rows, 0, 1, 1, positive_only=True)["missing"], 2)


if __name__ == "__main__":
    unittest.main()
