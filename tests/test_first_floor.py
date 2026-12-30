import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "scripts"))
from common import FLAG, flags, is_first_floor


class FirstFloorTests(unittest.TestCase):
    def test_first_floor_and_mixed_floor_formats(self):
        for value in ("一層", "一樓", "一二樓", "一.二層", "1", "1樓", "1F+2F", "1~3樓", "1層-2層", "1、2F", "1至3層"):
            with self.subTest(value=value):
                self.assertTrue(is_first_floor(value))

    def test_upper_floors_are_not_first_floor(self):
        for value in ("10", "10樓", "11層", "12層&13層&14層", "15F", "100樓", "1０樓", "十一層", "十二層", "地下1層", "二層", "", None):
            with self.subTest(value=value):
                self.assertFalse(is_first_floor(value))

    def test_flag_is_set_only_for_first_floor(self):
        base = {"備註": "", "棟及號": "A棟1號", "建物型態": "住宅大樓", "交易標的": "房地", "解約情形": "", "單價元平方公尺": "100000"}
        self.assertTrue(flags({**base, "移轉層次": "1F+2F"}) & FLAG["一樓"])
        self.assertFalse(flags({**base, "移轉層次": "12層&13層&14層"}) & FLAG["一樓"])


if __name__ == "__main__":
    unittest.main()
