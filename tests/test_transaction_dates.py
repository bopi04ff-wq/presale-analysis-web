"""Raw dates survive storage; ambiguous dates never enter published sale data."""
import json
from contextlib import closing
import datetime
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from resale_common import load_resale
from transaction_dates import transaction_date


def record(date, ident):
    return dict(season='115S4', county_code='a', county='臺北市', **{
        '鄉鎮市區': '合成區', '建案名稱': '合成建案', '交易年月日': date,
        '主要用途': '住家用', '編號': ident, '建物型態': '公寓(5樓含以下無電梯)', '交易標的': '房地(土地+建物)',
        '土地位置建物門牌': '臺北市合成區合成路1號', '備註': '', '棟及號': 'A棟2號',
        '移轉層次': '二層', '解約情形': '', '總價元': '10000000', '車位總價元': '0',
        '單價元平方公尺': '100000', '建物移轉總面積平方公尺': '100',
        '車位移轉總面積平方公尺': '0', '車位類別': '', '建築完成年月': '0800101',
        '建物現況格局-房': '3', '建物現況格局-廳': '2', '建物現況格局-衛': '1'})


def populate(con, table, rows):
    con.execute('CREATE TABLE ' + table + ' (' + ','.join('"' + k + '" TEXT' for k in rows[0]) + ')')
    con.executemany('INSERT INTO ' + table + ' VALUES (' + ','.join('?' for _ in rows[0]) + ')',
                    [list(r.values()) for r in rows])
    con.commit()


class TransactionDatesTests(unittest.TestCase):
    def test_database_builder_preserves_ambiguous_source_value(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'scripts').mkdir()
            shutil.copy2(ROOT / 'scripts/02_build_db.py', root / 'scripts')
            folder = root / 'raw_extracted/115S4'
            folder.mkdir(parents=True)
            (folder / 'manifest.csv').write_text('name,description\na_lvr_land_b.csv,臺北市預售屋買賣\na_lvr_land_a.csv,臺北市不動產買賣\n', encoding='utf-8')
            source = '編號,交易年月日\nid,date\nsynthetic,111229\n'
            for suffix in ['a', 'b', 'b_park', 'b_land']:
                (folder / ('a_lvr_land_' + suffix + '.csv')).write_text(source, encoding='utf-8')
            result = subprocess.run([sys.executable, '-X', 'utf8', str(root / 'scripts/02_build_db.py')], capture_output=True, text=True, encoding='utf-8')
            self.assertEqual(result.returncode, 0, result.stderr)
            with closing(sqlite3.connect(root / 'data/presale.db')) as con:
                for table in ['presale', 'resale', 'park', 'land']:
                    self.assertEqual(con.execute('SELECT 交易年月日 FROM ' + table).fetchone()[0], '111229')
            self.assertEqual((folder / 'a_lvr_land_a.csv').read_text(encoding='utf-8'), source)

    def test_date_boundaries_without_guessing_short_years(self):
        cutoff = datetime.date(2026, 12, 18)
        for raw, expected in [('1151218', cutoff), ('1130229', datetime.date(2024, 2, 29)), ('0990101', datetime.date(2010, 1, 1))]:
            self.assertEqual(transaction_date(raw, cutoff), (expected, None))
        for raw, reason in [('111229', 'ambiguous_format'), ('20261218', 'ambiguous_format'),
                            ('１１５１２１８', 'ambiguous_format'), ('', 'ambiguous_format'),
                            ('1120229', 'invalid_calendar'), ('1151301', 'invalid_calendar'),
                            ('1151219', 'future_date')]:
            self.assertEqual(transaction_date(raw, cutoff), (None, reason))

    def test_resale_rejects_ambiguous_invalid_future_but_keeps_delayed_reports(self):
        dates = ['111229', '1150230', '9990101', '', 'not-a-date', '1130229', '1100101', '1151218', '0990101']
        with closing(sqlite3.connect(':memory:')) as con:
            con.row_factory = sqlite3.Row
            populate(con, 'resale', [record(d, str(i)) for i, d in enumerate(dates)])
            self.assertEqual([r['交易年月日'] for r in load_resale(con)], ['1130229', '1100101', '1151218', '0990101'])
            self.assertEqual([r[0] for r in con.execute('SELECT 交易年月日 FROM resale')], dates)

    def test_both_builders_exclude_bad_dates_from_rows_period_trends_and_pairs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROOT / 'scripts', root / 'scripts', ignore=shutil.ignore_patterns('__pycache__'))
            (root / 'data').mkdir()
            (root / 'data/mrt_stations.json').write_text('[]', encoding='utf-8')
            good = [record('1151218', 'good-' + str(i)) for i in range(100)]
            good.append(record('1100101', 'delayed'))
            bad = [record(d, 'bad-' + str(i)) for i, d in enumerate(['111229', '1150001', '1150230', '9990101', ''])]
            with closing(sqlite3.connect(root / 'data/presale.db')) as con:
                for table in ['presale', 'resale']:
                    populate(con, table, good + bad)
            for script in ['07_build_app_data.py', '09_build_resale_app_data.py']:
                result = subprocess.run([sys.executable, '-X', 'utf8', str(root / 'scripts' / script)], capture_output=True, text=True, encoding='utf-8')
                self.assertEqual(result.returncode, 0, result.stderr)
            read = lambda p: json.loads((root / 'app/data' / p).read_text(encoding='utf-8'))
            pre, res = read('index.json'), read('r/index.json')
            for meta in [pre['meta'], res['meta']]:
                self.assertEqual((meta['date_min'], meta['date_max']), (20210101, 20261218))
                self.assertEqual(meta['date_quality']['excluded'], 5)
                self.assertTrue(all(202101 <= m <= 202612 for m in meta['months']))
            self.assertEqual(pre['meta']['total'], 101)
            self.assertEqual(res['meta']['rows'], 101)
            self.assertEqual(pre['projects'][0]['latest'], 20261218)
            self.assertEqual(pre['projects'][0]['k'], 101)
            presale_rows = read('a.json')[0]['rows']
            buildings = read('r/' + res['counties'][0]['d'][0]['f'] + '.json')
            resale_rows = buildings[0]['r']
            self.assertTrue(all(len(row) == 17 and row[15] == '' and row[16] == '住家用' for row in resale_rows), 'missing total floors remain empty, never inferred from transferred floor')
            for rows, id_index in [(presale_rows, 16), (resale_rows, 13)]:
                self.assertEqual(len(rows), 101)
                self.assertEqual(rows[0][0], 20210101)
                self.assertTrue(all(not r[id_index][2].startswith('bad-') for r in rows))
            self.assertTrue(all(p[0] >= 20210101 and p[2] <= 20261218 for b in buildings for p in b['p'] + b['q']))
            with closing(sqlite3.connect(root / 'data/presale.db')) as con:
                self.assertEqual(con.execute("SELECT 交易年月日 FROM resale WHERE 編號='bad-0'").fetchone()[0], '111229')
