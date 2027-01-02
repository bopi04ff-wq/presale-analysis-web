"""Compress official history to attributes only. No prices, IDs or remarks.

The output is versioned under app/report-data/buildings, so CI does not need
the 50 historical ZIPs. Rebuild explicitly with --raw raw/history.
"""
import argparse
import csv
import gzip
import io
import json
from pathlib import Path
import re
import unicodedata
import zipfile
from district_codes import district_code

ROOT = Path(__file__).resolve().parents[1]
# Post-merger official county filenames (historical files start in 2012).
COUNTIES = {'a':'臺北市','b':'臺中市','c':'基隆市','d':'臺南市','e':'高雄市','f':'新北市','g':'宜蘭縣','h':'桃園市','i':'嘉義市','j':'新竹縣','k':'苗栗縣','m':'南投縣','n':'彰化縣','o':'新竹市','p':'雲林縣','q':'嘉義縣','t':'屏東縣','u':'花蓮縣','v':'臺東縣','w':'金門縣','x':'澎湖縣','z':'連江縣'}


def attribute(row, county):
    if not row.get('交易標的', '').startswith('房地'):
        return None
    address = re.sub(r'\s+', '', unicodedata.normalize('NFKC', row.get('土地位置建物門牌', ''))).replace('台', '臺')
    match = re.match(r'^(.*?\d+(?:之\d+)?號(?:之\d+)?)', address)
    if not match or re.search('[~～至,，、]', match[1]):
        return None
    district = row.get('鄉鎮市區', '')
    house = match[1]
    prefix = county + (district if district != county else '')
    if house.startswith(prefix):
        house = house[len(prefix):]
    # A row has exactly six building attributes; no transaction values.
    return district_code(county, district), house, tuple(row.get(k, '').strip() for k in ['主要用途','建物型態','建築完成年月','總樓層數','移轉層次'])


def build(raw, out):
    groups = {}
    files = sorted(raw.glob('*.zip'))
    if not files:
        raise ValueError('No history ZIPs; use the committed attribute index in cloud builds')
    for path in files:
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                if not re.fullmatch('[a-z]_lvr_land_a.csv', name) or name[0] not in COUNTIES:
                    continue
                with z.open(name) as source:
                    rows = csv.DictReader(io.TextIOWrapper(source, encoding='utf-8-sig'))
                    next(rows, None)  # English header
                    for row in rows:
                        item = attribute(row, COUNTIES[name[0]])
                        if item:
                            code, house, attrs = item
                            groups.setdefault(code, {}).setdefault(house, set()).add(attrs)
        print(path.stem, flush=True)
    out.mkdir(parents=True, exist_ok=True)
    count = 0
    for code, houses in sorted(groups.items()):
        # Dictionaries eliminate repeated purpose/type/year/floor strings.
        values = sorted({v for rows in houses.values() for row in rows for v in row})
        ids = {v:i for i,v in enumerate(values)}
        payload = {'v': values, 'h': {h:sorted([ids[v] for v in row] for row in rows) for h,rows in sorted(houses.items())}}
        (out/(code+'.json.gz')).write_bytes(gzip.compress(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
        count += len(houses)
    meta = {'schema':1,'source':'內政部實價登錄','license':'政府資料開放授權條款第1版','seasons':[p.stem for p in files], 'districts':sorted(groups),'houses':count,'fields':['主要用途','建物型態','建築完成年月','總樓層數','移轉層次']}
    (out/'index.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('houses',count,'bytes',sum(p.stat().st_size for p in out.iterdir()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--raw', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=ROOT/'app/report-data/buildings')
    args = parser.parse_args()
    build(args.raw, args.out)
