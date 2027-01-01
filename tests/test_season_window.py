"""An incremental rebuild must not reintroduce extracted quarters outside the window."""
import csv
from contextlib import closing
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SeasonWindowTests(unittest.TestCase):
    def test_database_uses_only_latest_eight_extracted_quarters(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'scripts').mkdir()
            shutil.copy2(ROOT / 'scripts/02_build_db.py', root / 'scripts')
            seasons = ['113S4', '114S1', '114S2', '114S3', '114S4', '115S1', '115S2', '115S3', '115S4']
            for season in seasons:
                folder = root / 'raw_extracted' / season
                folder.mkdir(parents=True)
                with (folder / 'manifest.csv').open('w', encoding='utf-8', newline='') as f:
                    writer = csv.writer(f)
                    writer.writerows([['name', 'description'], ['a_lvr_land_b.csv', '臺北市預售屋買賣'], ['a_lvr_land_a.csv', '臺北市不動產買賣']])
                for suffix in ['a', 'b', 'b_park', 'b_land']:
                    (folder / ('a_lvr_land_' + suffix + '.csv')).write_text('編號\nid\nsynthetic\n', encoding='utf-8')
            result = subprocess.run([sys.executable, '-X', 'utf8', str(root / 'scripts/02_build_db.py')], capture_output=True, text=True, encoding='utf-8')
            self.assertEqual(result.returncode, 0, result.stderr)
            with closing(sqlite3.connect(root / 'data/presale.db')) as con:
                for table in ['presale', 'resale', 'park', 'land']:
                    self.assertEqual([r[0] for r in con.execute('SELECT DISTINCT season FROM ' + table + ' ORDER BY season')], seasons[1:])
