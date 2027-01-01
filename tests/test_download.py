"""Offline rebuild must neither fetch nor silently keep six-county extraction."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

spec = importlib.util.spec_from_file_location('download', Path(__file__).resolve().parents[1] / 'scripts/01_download.py')
download = importlib.util.module_from_spec(spec)
spec.loader.exec_module(download)


class DownloadTests(unittest.TestCase):
    def test_local_only_extracts_all_counties_without_network(self):
        with tempfile.TemporaryDirectory() as tmp:
            raw, ext = Path(tmp) / 'raw', Path(tmp) / 'extracted'
            raw.mkdir()
            for i in range(9):
                with zipfile.ZipFile(raw / ('%dS1.zip' % (107+i)), 'w') as z:
                    for code in 'abcdefghijkmnopqtuvwxz':
                        z.writestr(code + '_lvr_land_a.csv', 'synthetic')
                    z.writestr('a_lvr_land_b.csv', 'presale')
                    z.writestr('a_lvr_land_c.csv', 'rent')
            with patch.object(download, 'RAW', str(raw)), patch.object(download, 'EXT', str(ext)), patch.object(download, 'fetch', side_effect=AssertionError('offline mode fetched')):
                download.main(['--local-only'])
            self.assertEqual(len(list(ext.iterdir())), 8)
            self.assertFalse((ext / '107S1').exists())
            self.assertEqual(len(list((ext / '115S1').glob('*_lvr_land_a.csv'))), 22)
            self.assertTrue((ext / '115S1/a_lvr_land_b.csv').exists())
            self.assertFalse((ext / '115S1/a_lvr_land_c.csv').exists())

    def test_missing_local_archives_fails_without_fetch(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(download, 'RAW', tmp), patch.object(download, 'EXT', tmp + '/extracted'), patch.object(download, 'fetch', side_effect=AssertionError('offline mode fetched')):
            with self.assertRaisesRegex(ValueError, 'ZIP'):
                download.main(['--local-only'])
