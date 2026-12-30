import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from district_codes import district_code


class DistrictCodeTests(unittest.TestCase):
    def test_independent_of_volume_and_order(self):
        districts = [("臺北市", "中山區", 2), ("臺中市", "中山區", 100), ("新北市", "三重區", 5)]
        first = {(county, name): district_code(county, name) for county, name, _ in sorted(districts, key=lambda x: x[2])}
        second = {(county, name): district_code(county, name) for county, name, _ in sorted(districts, key=lambda x: -x[2])}
        self.assertEqual(first, second)
        self.assertEqual(len(set(first.values())), len(districts))
        self.assertTrue(all(code.startswith("d_") and len(code) == 18 for code in first.values()))

    def test_county_and_district_are_unambiguously_separated(self):
        self.assertNotEqual(district_code("甲", "乙丙"), district_code("甲乙", "丙"))


if __name__ == "__main__":
    unittest.main()
