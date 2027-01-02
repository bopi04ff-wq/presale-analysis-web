import sqlite3
import unittest
if __package__:
    from .test_transaction_dates import record, populate
else:
    from test_transaction_dates import record, populate
from resale_common import load_resale


class ComparableTests(unittest.TestCase):
    def test_unit_price_requires_separable_parking(self):
        from resale_common import comparable_unit
        row = record('1151201', 'synthetic-parking')
        row.update({'總價元':'16000000','建物移轉總面積平方公尺':'132.2314',
                    '車位移轉總面積平方公尺':'33.05785','車位總價元':'1000000',
                    '車位類別':'坡道平面','交易標的':'房地(土地+建物)+車位'})
        self.assertEqual(comparable_unit(row), 50.0)
        row['車位總價元'] = '0'
        self.assertIsNone(comparable_unit(row))
        row['車位總價元'] = '1000000'
        row['車位移轉總面積平方公尺'] = ''
        self.assertIsNone(comparable_unit(row))

    def test_history_contains_only_attributes(self):
        import importlib.util
        from pathlib import Path
        path = Path(__file__).resolve().parents[1] / 'scripts/15_build_building_attributes.py'
        spec = importlib.util.spec_from_file_location('history', path)
        history = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(history)
        row = record('1010101', 'never-publish-id')
        row.update({'主要用途': '工業用', '總樓層數': '五層'})
        code, house, values = history.attribute(row, '臺北市')
        self.assertEqual(house, '合成路1號')
        self.assertEqual(values, ('工業用','公寓(5樓含以下無電梯)','0800101','五層','二層'))
        self.assertNotIn('10000000', values)

    def test_other_building_real_estate_keeps_purpose(self):
        row = record('1151201', 'synthetic-other')
        row.update({'建物型態': '其他', '主要用途': '工業用'})
        with sqlite3.connect(':memory:') as con:
            con.row_factory = sqlite3.Row
            populate(con, 'resale', [row])
            rows = load_resale(con)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['主要用途'], '工業用')

    def test_partial_ownership_excluded(self):
        row = record('1151201', 'synthetic-share')
        row['備註'] = '本交易為持分買賣'
        from resale_common import flags, EXCL
        self.assertTrue(flags(row) & EXCL)
