import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location('rent', pathlib.Path(__file__).parents[1] / 'scripts/12_build_report_rent.py')

class RentTests(unittest.TestCase):
    def test_classification_and_no_private_remarks(self):
        self.assertTrue(pathlib.Path(spec.origin).exists(), 'rental builder must exist')
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        row = {'交易標的':'租賃房屋','出租型態':'整棟(戶)出租','主要用途':'住家用','租賃年月日':'1150901','總額元':'25000','建物總面積平方公尺':'99.17355','土地位置建物門牌':'合成路10號','建物型態':'公寓(5樓含以下無電梯)','租賃層次':'二層','備註':'續租，姓名電話不可發布','鄉鎮市區':'合成區'}
        r=m.convert(row)
        self.assertEqual(r[2], '整戶'); self.assertEqual(r[3],25000); self.assertEqual(r[4],30)
        self.assertIn('續租',r[7]); self.assertNotIn('姓名',str(r))
        row['出租型態']='獨立套房'; self.assertEqual(m.convert(row)[2],'獨立套房')
        row['出租型態']='分租套房'; self.assertEqual(m.convert(row)[2],'分租套房')
        row['出租型態']=''; self.assertEqual(m.convert(row)[2],'型態未查得')
        row['總額元']=''; row['建物總面積平方公尺']=''; self.assertIsNone(m.convert(row)[3]); self.assertIsNone(m.convert(row)[4])
        row['主要用途']='商業用'; self.assertIsNone(m.convert(row))
        row['主要用途']='住家用'; row['交易標的']='車位'; self.assertIsNone(m.convert(row))

if __name__=='__main__': unittest.main()
