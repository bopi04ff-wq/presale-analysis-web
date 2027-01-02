"""Exercise the deployment gate with small synthetic, season-independent data."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from district_codes import district_code


class CoverageTests(unittest.TestCase):
    def check_counties(self, codes, empty=None):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'scripts').mkdir()
            for source in (ROOT / 'scripts').glob('*.py'):
                shutil.copy2(source, root / 'scripts' / source.name)
            data = root / 'app/data'
            (data / 'r').mkdir(parents=True)
            (data / 'index.json').write_text(json.dumps({'meta': {'total': 70000, 'projects': 4000}}))
            counties = []
            for code in codes:
                districts = [] if code == empty else [
                    {'n': str(i), 'f': district_code(code, str(i)), 'b': 1}
                    for i in range(20)]
                counties.append({'c': code, 'n': code, 'd': districts})
                (data / 'r' / ('search-' + code + '.json')).write_text(json.dumps(
                    [[d['f'], 'building', '', '', None, None, 1, {}] for d in districts]))
            (data / 'r/index.json').write_text(json.dumps({'meta': {'rows': 250000}, 'counties': counties}))
            history = root / 'app/report-data/buildings'
            history.mkdir(parents=True)
            names = [str(i) for i in range(300)]
            for name in names:
                (history / (name + '.json.gz')).write_bytes(b'')
            (history / 'index.json').write_text(json.dumps(
                {'schema': 1, 'seasons': names[:50], 'districts': names,
                 'fields': ['主要用途', '建物型態', '建築完成年月', '總樓層數', '移轉層次']}, ensure_ascii=False), encoding='utf-8')
            result = subprocess.run([sys.executable, '-X', 'utf8', str(root / 'scripts/10_check.py')], capture_output=True, text=True, encoding='utf-8')
            return result.returncode, result.stdout, (root / 'status/last_update.txt').exists()

    def test_islands_can_have_no_listable_transactions(self):
        for codes in ['abcdefghijkmnopqtuvwx', 'abcdefghijkmnopqtuv']:
            with self.subTest(codes=codes):
                code, output, recorded = self.check_counties(codes)
                self.assertEqual(code, 0, output)
                self.assertTrue(recorded)

    def test_each_mainland_county_is_required(self):
        for missing in 'abcdefghijkmnopqtuv':
            with self.subTest(missing=missing):
                code, _, recorded = self.check_counties('abcdefghijkmnopqtuvwxz'.replace(missing, ''))
                self.assertNotEqual(code, 0)
                self.assertFalse(recorded)

    def test_unknown_duplicate_and_empty_counties_fail(self):
        for codes, empty in [('abcdefghijkmnopqtuvwxzl', None), ('abcdefghijkmnopqtuvwxza', None), ('abcdefghijkmnopqtuvwxz', 'a')]:
            with self.subTest(codes=codes, empty=empty):
                code, _, recorded = self.check_counties(codes, empty)
                self.assertNotEqual(code, 0)
                self.assertFalse(recorded)
