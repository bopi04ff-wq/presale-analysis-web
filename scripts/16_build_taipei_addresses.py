"""Build a versioned, district-sharded snapshot from the official Taipei CSV.

Source https://data.gov.tw/dataset/155472 (free Open Government Data License v1).
The raw file stays outside the repository. Runtime lookups are entirely local.
"""
import csv
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('geo', ROOT/'scripts/11_build_report_places.py')
geo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(geo)
DISTRICTS = '松山 信義 大安 中山 中正 大同 萬華 文山 南港 內湖 士林 北投'.split()


def address(row):
    code = row.get('鄉鎮市區代碼', '')
    codes = {f'63000{i:02d}0': name+'區' for i,name in enumerate(DISTRICTS,1)}
    district = codes.get(code)
    parts = [unicodedata.normalize('NFKC',row.get(k,'')).strip() for k in ['街路段','地區','巷','弄','號']]
    text = ''.join(parts)
    match = re.match(r'^(.+?\d+(?:之\d+)?號(?:之\d+)?)',text)
    if not district or not match or re.search('[~～至,，、]',match[1]):
        return None
    return district, '臺北市'+district+match[1]


def build(raw):
    out = ROOT/'app/report-data'
    groups = {}
    with raw.open(encoding='utf-8-sig',newline='') as f:
        for row in csv.DictReader(f):
            parsed = address(row)
            try:
                x,y = float(row['橫座標']),float(row['縱座標'])
                point = geo.point(*geo.twd97(x,y)) if 150000<x<350000 and 2400000<y<2900000 else None
            except (ValueError,KeyError):
                point = None
            if parsed and point:
                district,full = parsed
                groups.setdefault(district,{}).setdefault(full,set()).add(tuple(point))
    index = json.loads((out/'addresses.json').read_text(encoding='utf8'))
    index = [x for x in index if x['county']!='臺北市']
    source = {'name':'臺北市門牌位置數值資料','page':'https://data.gov.tw/dataset/155472','date':'2026-12-02','downloaded':'2027-01-02','license':'政府資料開放授權條款第1版'}
    count=conflicts=0
    for district,houses in sorted(groups.items()):
        rows = [[h,*next(iter(points))] for h,points in sorted(houses.items()) if len(points)==1]
        conflicts += sum(len(p)>1 for p in houses.values())
        filename='taipei-address-'+hashlib.sha256(district.encode()).hexdigest()[:10]+'.json.gz'
        (out/filename).write_bytes(gzip.compress(json.dumps({'source':source,'rows':rows},ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
        index.append({'file':filename,'county':'臺北市','district':district})
        count += len(rows)
    if len(groups)!=12 or count<100000:
        raise ValueError('Taipei address coverage incomplete')
    (out/'addresses.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    metadata={**source,'url':'https://data.taipei/api/dataset/b7c8e724-1e98-45ee-a0bd-f3840623ed97/resource/ce76ca0c-7f94-4935-ab47-1d2a41ca2abb/download','bytes':raw.stat().st_size,'sha256':hashlib.sha256(raw.read_bytes()).hexdigest(),'houses':count,'ambiguousCoordinatesOmitted':conflicts,'districts':12}
    (ROOT/'docs/TAIPEI_ADDRESS_SOURCE.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(metadata,ensure_ascii=False))


if __name__=='__main__':
    build(Path(sys.argv[1]))
