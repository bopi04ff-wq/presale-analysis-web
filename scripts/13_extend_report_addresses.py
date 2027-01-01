"""Offline official address snapshots. Pass the external raw-download directory.

Only government house numbers and coordinates are published; no customer inputs.
District codes: municipal code tables linked in docs/REPORT_NEXT.md.
"""
import csv
import gzip
import hashlib
import importlib.util
import json
import pathlib
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('places_builder', ROOT/'scripts/11_build_report_places.py')
geo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(geo)
DISTRICTS = {
    '桃園市': ('68', '桃園 中壢 大溪 楊梅 蘆竹 大園 龜山 八德 龍潭 平鎮 新屋 觀音 復興'.split()),
    '臺南市': ('67', '新營 鹽水 白河 柳營 後壁 東山 麻豆 下營 六甲 官田 大內 佳里 學甲 西港 七股 將軍 北門 新化 善化 新市 安定 山上 玉井 楠西 南化 左鎮 仁德 歸仁 關廟 龍崎 永康 東 南 北 安南 安平 中西'.split())
}


def address(row, county):
    prefix, districts = DISTRICTS[county]
    codes = {f'{prefix}{i:03d}00': name+'區' for i,name in enumerate(districts,1)}
    district = codes.get(row.get('鄉鎮市區代碼') or row.get('地址-行政區域代碼'))
    values = [unicodedata.normalize('NFKC', (row.get(k) or '').strip()) for k in ['街路段','地區','巷','弄','號']]
    if not district or not values[-1] or not (values[0] or values[1]):
        return None
    return district, county+district+''.join(values)


def build(raw):
    manifest = json.loads((ROOT/'docs/REPORT_NEXT_SOURCES.json').read_text(encoding='utf8'))
    assert sum(s['bytes'] for s in manifest) <= 200_000_000
    out = ROOT/'app/report-data'
    index = json.loads((out/'addresses.json').read_text(encoding='utf8'))
    stats = []
    for source in [s for s in manifest if s['category']=='address']:
        file = raw/source['file']
        assert file.stat().st_size == source['bytes']
        assert hashlib.sha256(file.read_bytes()).hexdigest() == source['sha256']
        county = source['county']
        index = [x for x in index if x['county'] != county]
        groups, skipped = {}, 0
        with file.open(encoding='utf-8-sig',newline='') as stream:
            for row in csv.DictReader(stream):
                parsed = address(row,county)
                try:
                    x = float(row.get('橫座標') or row.get('橫座標[E 坐標]'))
                    y = float(row.get('縱座標') or row.get('縱座標[N 坐標]'))
                    point = geo.point(*geo.twd97(x,y)) if 150000<x<350000 and 2400000<y<2900000 else None
                except (ValueError,TypeError):
                    point = None
                if not parsed or not point:
                    skipped += 1
                    continue
                district, full = parsed
                groups.setdefault(district,set()).add((full,*point))
        total_bytes = count = 0
        for district, rows in groups.items():
            filename = source['id']+'-'+hashlib.sha256(district.encode()).hexdigest()[:10]+'.json.gz'
            payload = {'source':{k:source[k] for k in ['name','page','date','downloaded','license']},'rows':sorted(rows)}
            compressed = gzip.compress(json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)
            (out/filename).write_bytes(compressed)
            index.append({'file':filename,'county':county,'district':district})
            total_bytes += len(compressed)
            count += len(rows)
        stats.append({'county':county,'districts':len(groups),'rows':count,'skipped':skipped,'bytes':total_bytes})
    (out/'addresses.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    (ROOT/'docs/REPORT_ADDRESS_BUILD.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(stats,ensure_ascii=False))


if __name__ == '__main__':
    build(pathlib.Path(sys.argv[1]))
