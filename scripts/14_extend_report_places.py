"""Merge allowlisted official facility fields from externally stored snapshots."""
import csv
import hashlib
import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]


def clean(value):
    return re.sub(r'<[^>]*>', '', html.unescape(value or '')).strip()


def record(source, row):
    name = row.get('name') or row.get('hosp_name') or row.get('市場名稱')
    address = clean(row.get('address') or row.get('hosp_addr') or row.get('地點'))
    district = clean(row.get('district') or row.get('area'))
    if not district:
        match = re.search(r'(?:嘉義市)?([東西]區)', address)
        district = match.group(1) if match else ''
    try:
        lat = float(row.get('latitude_wgs84ay') or row.get('wgs84ay_latitude') or row.get('緯度'))
        lon = float(row.get('longitude_wgs84ax') or row.get('wgs84ax_longitude') or row.get('經度'))
        point = [round(lat, 6), round(lon, 6)] if 21 < lat < 27 and 118 < lon < 123 else None
    except (ValueError, TypeError):
        point = None
    return dict(source=source['id'], category=source['category'], name=clean(name),
                address=address, county=source['county'], district=district,
                point=point, date=source['date'])


def build(raw):
    manifest = json.loads((ROOT/'docs/REPORT_NEXT_SOURCES.json').read_text(encoding='utf8'))
    file = ROOT/'app/report-data/places.json'
    data = json.loads(file.read_text(encoding='utf8'))
    stats = []
    for source in (s for s in manifest if s['category'] != 'address'):
        content = (raw/source['file']).read_bytes()
        assert len(content) == source['bytes']
        assert hashlib.sha256(content).hexdigest() == source['sha256']
        data['places'] = [p for p in data['places'] if p['source'] != source['id']]
        rows = [record(source, row) for row in csv.DictReader(content.decode('utf-8-sig').splitlines())]
        rows = [r for r in rows if r['name'] and r['address']]
        # A located version replaces the same facility, not another facility nearby.
        keys = {(r['category'], r['county'], r['name']) for r in rows}
        data['places'] = [p for p in data['places'] if (p['category'], p['county'], p['name']) not in keys]
        data['places'].extend(rows)
        data['sources'] = [s for s in data['sources'] if s['id'] != source['id']]
        data['sources'].append({k:source[k] for k in ['id','name','url','page','date','downloaded','license','coverage']})
        stats.append(dict(id=source['id'], rows=len(rows), located=sum(bool(r['point']) for r in rows)))
    file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    (ROOT/'docs/REPORT_FACILITY_BUILD.json').write_text(json.dumps(stats, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    print(json.dumps(stats))


if __name__ == '__main__':
    build(pathlib.Path(sys.argv[1]))
