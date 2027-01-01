import importlib.util
import pathlib
import unittest

SCRIPT = pathlib.Path(__file__).resolve().parents[1] / 'scripts' / '11_build_report_places.py'

class ReportPlacesTests(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SCRIPT.exists(), 'report data builder must exist')
        spec = importlib.util.spec_from_file_location('places', SCRIPT)
        self.p = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.p)

    def test_missing_coordinates_and_html_are_not_published(self):
        self.assertIsNone(self.p.point('', '121'))
        self.assertIsNone(self.p.point('0', '0'))
        self.assertEqual(self.p.clean('<b>公園</b>\t'), '公園')
        self.assertEqual(self.p.point('25', '121'), [25.0, 121.0])

    def test_twd97_projection_origin_and_central_meridian(self):
        lat, lon = self.p.twd97(250000, 0)
        self.assertAlmostEqual(lat, 0, places=7)
        self.assertAlmostEqual(lon, 121, places=7)
        lat, lon = self.p.twd97(250000, 2765777.564)
        self.assertAlmostEqual(lat, 25, places=5)
        self.assertAlmostEqual(lon, 121, places=7)

if __name__ == '__main__':
    unittest.main()
