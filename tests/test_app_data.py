"""Validate generated data before a public deployment."""
import json
import datetime
import os
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from district_codes import district_code
from resale_coverage import coverage_errors
from transaction_dates import transaction_date

DATA = Path(os.environ.get("TEST_APP_DIR", ROOT / "app")) / "data"


def read(path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


class AppDataTests(unittest.TestCase):
    def assert_sale_date(self, value, meta):
        text = str(value)
        self.assertEqual(len(text), 8)
        day = datetime.date(int(text[:4]), int(text[4:6]), int(text[6:]))
        roc = f'{day.year - 1911:03d}{day.month:02d}{day.day:02d}'
        self.assertEqual(transaction_date(roc, datetime.date.fromisoformat(meta['built'])), (day, None))

    def test_nationwide_coverage_and_deployment_budget(self):
        index = read(DATA / 'r/index.json')
        self.assertEqual(coverage_errors(index['counties']), [])
        self.assertTrue(all(c['d'] for c in index['counties']))
        self.assertLess(sum(p.stat().st_size for p in DATA.parent.rglob('*') if p.is_file()), 500_000_000)

    def assert_summary(self, summary, rows, price_index, flag_index, mask, positive_only=False):
        missing = lambda row: row[price_index] is None or (positive_only and row[price_index] <= 0)
        excluded = [row for row in rows if row[flag_index] & mask]
        included = [row for row in rows if not row[flag_index] & mask and not missing(row)]
        self.assertEqual(summary["total"], len(rows))
        self.assertEqual(summary["included"], len(included))
        self.assertEqual(summary["excluded"], len(excluded))
        self.assertEqual(summary["missing"], sum(missing(row) for row in rows))
        reasons = {str(1 << bit): sum(bool(row[flag_index] & (1 << bit)) for row in excluded)
                   for bit in range(mask.bit_length()) if mask & (1 << bit)}
        self.assertEqual(summary["reasons"], {key: count for key, count in reasons.items() if count})

    def test_presale_index_and_shards_match(self):
        index = read(DATA / "index.json")
        projects = index["projects"]
        self.assertTrue(projects and index["meta"]["months"])
        self.assertEqual(index["meta"]["projects"], len(projects))
        self.assertEqual(index["meta"]["date_min"], min(p["lo"] for p in projects))
        self.assertEqual(index["meta"]["date_max"], max(p["hi"] for p in projects))
        self.assertEqual(index["meta"]["date_latest"], max(p["latest"] for p in projects if p["latest"] is not None))
        expected = {(p["c"], p["id"]): p["t"] for p in projects}
        latest = {(p["c"], p["id"]): p["latest"] for p in projects}
        summaries = {(p["c"], p["id"]): p["sc"] for p in projects}
        self.assertEqual(len(expected), len(projects))
        found = {}
        transaction_ids = set()
        for county in {p["c"] for p in projects}:
            for project in read(DATA / (county + ".json")):
                key = (county, project["id"])
                self.assertNotIn(key, found)
                self.assertTrue(all(isinstance(row, list) and len(row) >= 18 and len(row[17]) == 12 and all(isinstance(v, str) for v in row[17]) and len(row[16]) == 3 and all(row[16]) and isinstance(row[13], str) and (row[14] is None or isinstance(row[14], int)) and isinstance(row[15], str) for row in project["rows"]))
                self.assertTrue(all(row[11] == "" and row[17][7] == "" for row in project["rows"]), "預售備註原文不得發布")
                for row in project["rows"]:
                    self.assert_sale_date(row[0], index['meta'])
                    identity = tuple(row[16])
                    self.assertNotIn(identity, transaction_ids)
                    transaction_ids.add(identity)
                completed = [row[0] for row in project["rows"] if not row[10] & 16]
                self.assertEqual(latest[key], max(completed) if completed else None)
                self.assert_summary(summaries[key], project["rows"], 5, 10, index["meta"]["mask"])
                found[key] = len(project["rows"])
        self.assertEqual(found, expected)

    def test_resale_index_search_and_shards_match(self):
        index = read(DATA / "r" / "index.json")
        self.assertTrue(index["counties"] and index["meta"]["months"])
        codes = set()
        transaction_ids = set()
        dates = []
        for county in index["counties"]:
            expected = {}
            for district in county["d"]:
                code = district["f"]
                self.assertEqual(code, district_code(county["n"], district["n"]))
                self.assertNotIn(code, codes)
                codes.add(code)
                buildings = read(DATA / "r" / (code + ".json"))
                self.assertEqual(len(buildings), district["b"])
                district_rows = []
                for building in buildings:
                    key = (code, building["id"])
                    self.assertNotIn(key, expected)
                    self.assertTrue(all(isinstance(row, list) and len(row) >= 15 and len(row[14]) == 12 and all(isinstance(v, str) for v in row[14]) and len(row[13]) == 3 and all(row[13]) and isinstance(row[12], str) for row in building["r"]))
                    self.assertTrue(all(row[9] == "" and row[14][7] == "" for row in building["r"]), "中古備註原文不得發布")
                    for row in building["r"]:
                        self.assert_sale_date(row[0], index['meta'])
                        identity = tuple(row[13])
                        self.assertNotIn(identity, transaction_ids)
                        transaction_ids.add(identity)
                    for pair in building['p'] + building['q']:
                        self.assert_sale_date(pair[0], index['meta'])
                        self.assert_sale_date(pair[2], index['meta'])
                    dates.extend(row[0] for row in building["r"])
                    self.assert_summary(building["sc"], building["r"], 3, 8, index["meta"]["excl"], True)
                    district_rows.extend(row for row in building["r"] if row[0] // 100 in index["meta"]["months"])
                    expected[key] = [code, building["id"], building["a"], building["ty"], building["by"], building["m"], building["k"], building["sc"]]
                self.assert_summary(district["sc"], district_rows, 3, 8, index["meta"]["excl"], True)
            search = read(DATA / "r" / ("search-" + county["c"] + ".json"))
            actual = {(row[0], row[1]): row for row in search}
            self.assertEqual(len(actual), len(search))
            self.assertEqual(actual, expected)
            compact = read(DATA / "r" / ("search-v2-" + county["c"] + ".json"))
            self.assertEqual(len(compact), len(search))
            for row in compact:
                original = expected[(row[0], row[1])]
                summary = original[7]
                self.assertEqual(row[:7], original[:7])
                self.assertEqual(row[7], [summary["included"], summary["excluded"], summary["missing"], summary["reasons"]])
        self.assertEqual(index["meta"]["date_min"], min(dates))
        self.assertEqual(index["meta"]["date_max"], max(dates))


if __name__ == "__main__":
    unittest.main()
