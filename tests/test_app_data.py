"""Validate generated data before a public deployment."""
import json
import os
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from district_codes import district_code

DATA = Path(os.environ.get("TEST_APP_DIR", ROOT / "app")) / "data"


def read(path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


class AppDataTests(unittest.TestCase):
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
        self.assertEqual(len(expected), len(projects))
        found = {}
        for county in {p["c"] for p in projects}:
            for project in read(DATA / (county + ".json")):
                key = (county, project["id"])
                self.assertNotIn(key, found)
                self.assertTrue(all(isinstance(row, list) and len(row) >= 13 for row in project["rows"]))
                completed = [row[0] for row in project["rows"] if not row[10] & 16]
                self.assertEqual(latest[key], max(completed) if completed else None)
                found[key] = len(project["rows"])
        self.assertEqual(found, expected)

    def test_resale_index_search_and_shards_match(self):
        index = read(DATA / "r" / "index.json")
        self.assertTrue(index["counties"] and index["meta"]["months"])
        codes = set()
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
                for building in buildings:
                    key = (code, building["id"])
                    self.assertNotIn(key, expected)
                    self.assertTrue(all(isinstance(row, list) and len(row) >= 12 for row in building["r"]))
                    dates.extend(row[0] for row in building["r"])
                    expected[key] = [code, building["id"], building["a"], building["ty"], building["by"], building["m"], building["k"]]
            search = read(DATA / "r" / ("search-" + county["c"] + ".json"))
            actual = {(row[0], row[1]): row for row in search}
            self.assertEqual(len(actual), len(search))
            self.assertEqual(actual, expected)
        self.assertEqual(index["meta"]["date_min"], min(dates))
        self.assertEqual(index["meta"]["date_max"], max(dates))


if __name__ == "__main__":
    unittest.main()
