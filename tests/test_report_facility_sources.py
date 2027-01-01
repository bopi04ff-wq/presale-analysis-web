import importlib.util
import pathlib
import unittest
spec=importlib.util.spec_from_file_location('facilities',pathlib.Path(__file__).resolve().parents[1]/'scripts/14_extend_report_places.py')
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class FacilitySources(unittest.TestCase):
    def test_allowlist_and_coordinates(self):
        source={'id':'ntpc-pharmacy','category':'pharmacy','county':'新北市','date':'2026-07-02'}
        row={'name':'<b>合成藥局</b>','district':'合成區','address':'新北市合成區合成路','longitude_wgs84ax':'121.5','latitude_wgs84ay':'25.1','telephone':'PRIVATE','name_per':'PRIVATE'}
        got=module.record(source,row)
        self.assertEqual(got['name'],'合成藥局')
        self.assertEqual(got['point'],[25.1,121.5])
        self.assertNotIn('PRIVATE',str(got))
        row['latitude_wgs84ay']=''
        self.assertIsNone(module.record(source,row)['point'])
