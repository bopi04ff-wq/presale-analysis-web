import importlib.util
import pathlib
import unittest

PATH = pathlib.Path(__file__).resolve().parents[1] / 'scripts' / '13_extend_report_addresses.py'
spec = importlib.util.spec_from_file_location('address_sources', PATH)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class AddressSources(unittest.TestCase):
    def test_address_components_and_codes(self):
        row = {'鄉鎮市區代碼':'6800100','街路段':'合成路','地區':'','巷':'12巷','弄':'3弄','號':'10之1號'}
        self.assertEqual(module.address(row, '桃園市'), ('桃園區','桃園市桃園區合成路12巷3弄10之1號'))
        row = {'地址-行政區域代碼':'6703700','街路段':'','地區':'合成地名','號':'１號'}
        self.assertEqual(module.address(row, '臺南市'), ('中西區','臺南市中西區合成地名1號'))
        row['地址-行政區域代碼']='0000000'
        self.assertIsNone(module.address(row, '臺南市'))

    def test_missing_number_and_empty_location_are_not_invented(self):
        self.assertIsNone(module.address({'鄉鎮市區代碼':'6800100','街路段':'合成路'}, '桃園市'))
        self.assertIsNone(module.address({'鄉鎮市區代碼':'6800100','號':'1號'}, '桃園市'))
