"""Build the reviewed batch-3 snapshot offline. Raw downloads are untrusted data.

Run after downloading the exact resources in docs/REPORT_DATA_SOURCES.json to
raw/report-batch3. No runtime geocoding; no network requests in this builder.
"""
import csv
import hashlib
import html
import json
import math
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / 'raw' / 'report-batch3'
OUT = ROOT / 'app' / 'report-data'
LICENSE = '政府資料開放授權條款第 1 版'


def clean(value):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]*>', '', str(value or '')))).strip()[:160]


def point(lat, lon):
    try:
        lat, lon = float(lat), float(lon)
        return [round(lat, 6), round(lon, 6)] if 20 <= lat <= 27 and 116 <= lon <= 124 else None
    except (ValueError, TypeError):
        return None


def twd97(x, y):
    # Inverse Transverse Mercator, GRS80, central meridian 121E, k0 .9999,
    # false easting 250000, false northing 0 (EPSG:3826).
    a, e2, k = 6378137.0, 0.00669438002290, .9999
    e1 = (1-math.sqrt(1-e2))/(1+math.sqrt(1-e2))
    mu = (y/k)/(a*(1-e2/4-3*e2**2/64-5*e2**3/256))
    p = mu+(3*e1/2-27*e1**3/32)*math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*math.sin(4*mu)+151*e1**3/96*math.sin(6*mu)+1097*e1**4/512*math.sin(8*mu)
    n = a/math.sqrt(1-e2*math.sin(p)**2)
    r = a*(1-e2)/(1-e2*math.sin(p)**2)**1.5
    t, c, d, ep = math.tan(p)**2, e2/(1-e2)*math.cos(p)**2, (x-250000)/(n*k), e2/(1-e2)
    lat = p-n*math.tan(p)/r*(d*d/2-(5+3*t+10*c-4*c*c-9*ep)*d**4/24+(61+90*t+298*c+45*t*t-252*ep-3*c*c)*d**6/720)
    lon = (d-(1+2*t+c)*d**3/6+(5-2*c+28*t-3*c*c+8*ep+24*t*t)*d**5/120)/math.cos(p)
    return [math.degrees(lat), 121+math.degrees(lon)]


def rows(name):
    raw = (RAW / name).read_bytes()
    try:
        text = raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        text = raw.decode('cp950')
    return list(csv.DictReader(text.splitlines()))


def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


def build():
    manifest = json.loads((ROOT / 'docs' / 'REPORT_DATA_SOURCES.json').read_text(encoding='utf8'))
    assert sum(x['bytes'] for x in manifest) <= 50_000_000
    for source in manifest:
        file = ROOT / source['localInput']
        raw = file.read_bytes()
        assert len(raw) == source['bytes'] and hashlib.sha256(raw).hexdigest() == source['sha256'], source['file']
    OUT.mkdir(exist_ok=True)
    sources = [{k: s[k] for k in ['id', 'name', 'url', 'page', 'date', 'downloaded', 'license', 'coverage']} for s in manifest if s['category'] != 'address']
    places = []

    def add(source, category, name, address, lat=None, lon=None, county='', district='', date=''):
        name, address = clean(name), clean(address)
        if not name:
            return
        p = point(lat, lon)
        places.append(dict(source=source, category=category, name=name, address=address, point=p, county=clean(county), district=clean(district), date=date))

    for s in manifest:
        sid, cat, file = s['id'], s['category'], s['file']
        if cat == 'address':
            district = s['district']
            points = set()
            for r in rows(file):
                try:
                    x, y = float(r['橫座標']), float(r['縱座標'])
                    if not (150000 < x < 350000 and 2400000 < y < 2900000):
                        continue
                    p = point(*twd97(x, y))
                except (ValueError, TypeError):
                    continue
                address = unicodedata.normalize('NFKC', clean(r['地址']))
                if p and address:
                    points.add(('新竹市'+district+address, *p))
            write(sid+'.json', dict(source={k:s[k] for k in ['name','page','date','downloaded','license']}, rows=sorted(points)))
        elif cat == 'station':
            for r in json.loads((ROOT / s['localInput']).read_text(encoding='utf8')):
                add(sid, cat, r['MARKNAME1'], r['ADDRESS'], r['lat'], r['lon'], r.get('縣市'), r.get('區'), r.get('UPD_YYYYMM', ''))
        elif cat == 'park':
            for r in json.loads((RAW / file).read_text(encoding='utf8')):
                add(sid,cat,r['pm_name'],r['pm_location'],r['pm_Latitude'],r['pm_Longitude'],'臺北市',r['pm_regions'])
        else:
            for r in rows(file):
                name = r.get('schoolname') or r.get('機構名稱') or r.get('局名') or r.get('市集名稱')
                address = r.get('address') or r.get('地址') or r.get('市集地址')
                county = r.get('縣市') or ('臺北市' if cat in ['school','medical','pharmacy'] else '')
                match = re.search(r'([^縣市]{1,3}[區鄉鎮])', address or '')
                add(sid,cat,name,address,r.get('緯度'),r.get('經度'),county,r.get('鄉鎮市區') or (match[1] if match else ''))
    write('places.json', dict(sources=sources, places=places, built='2027-01-01'))
    write('addresses.json', [dict(file=s['id']+'.json',county='新竹市',district=s['district']) for s in manifest if s['category']=='address'])
    print('places', len(places), 'with coordinates', sum(p['point'] is not None for p in places))
    print('published bytes', sum(p.stat().st_size for p in OUT.glob('*.json')))


if __name__ == '__main__':
    build()
