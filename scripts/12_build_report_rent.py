"""Build rental district snapshots from existing ZIPs only; never downloads."""
import collections
import csv
import datetime
import io
import json
import math
from pathlib import Path
import re
import sys
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from district_codes import district_code
from resale_common import pdate

ROOT = Path(__file__).resolve().parents[1]
TYPES = {'整棟(戶)出租':'整戶', '分租套房':'分租套房', '分租雅房':'分租雅房', '獨立套房':'獨立套房', '分層出租':'分層出租'}

def positive(value):
    try:
        n = float(value)
        return n if math.isfinite(n) and n > 0 else None
    except (TypeError, ValueError):
        return None

def convert(r):
    if not r.get('交易標的','').startswith('租賃房屋'): return None
    # Explicit residential uses only; do not mix offices/stores into home rents.
    use = r.get('主要用途','')
    if not re.search('住家|住宅',use) or re.search('商|工|店|辦公',use): return None
    d = pdate(r.get('租賃年月日'))
    if not d: return None
    area = positive(r.get('建物總面積平方公尺'))
    remark = r.get('備註','')
    tags = []
    for pattern, label in [('續租','續租'), ('含.*(?:管理|水|電|網路|瓦斯).*費|包.*費','租金含部分費用'), ('親友|親屬|員工|特殊關係','特殊關係'), ('增建|未登記|頂樓加蓋','含增建或未登記')]:
        if re.search(pattern,remark): tags.append(label)
    if '車位' in r.get('交易標的',''): tags.append('含車位')
    return [d.isoformat(), r.get('土地位置建物門牌','').strip(), TYPES.get(r.get('出租型態'), '型態未查得'), positive(r.get('總額元')), round(area / 3.305785,2) if area else None, r.get('租賃層次',''), r.get('建物型態','').split('(')[0], tags]

def build():
    files = sorted((p for p in (ROOT/'raw').glob('*.zip') if re.fullmatch(r'\d{3}S[1-4]',p.stem)),reverse=True)[:8]
    if not files: raise ValueError('No local quarterly ZIPs; no download attempted')
    districts = collections.defaultdict(dict)
    for file in files:
        with zipfile.ZipFile(file) as z:
            manifest=list(csv.DictReader(io.StringIO(z.read('manifest.csv').decode('utf-8-sig'))))
            counties={r['name'][0]:r['description'].replace('不動產租賃','') for r in manifest if r['name'].endswith('_lvr_land_c.csv')}
            for name in z.namelist():
                if not re.fullmatch(r'[a-z]_lvr_land_c\.csv',name): continue
                county=counties[name[0]]
                for raw in csv.DictReader(io.StringIO(z.read(name).decode('utf-8-sig'))):
                    row=convert(raw)
                    if row and raw.get('鄉鎮市區'):
                        # Latest release wins for the same government record identifier.
                        ident=raw.get('編號') or json.dumps(row,ensure_ascii=False)
                        districts[(county,raw['鄉鎮市區'])].setdefault(ident,row)
    out=ROOT/'app/data/rent';out.mkdir(parents=True,exist_ok=True)
    index={'meta':{'built':datetime.date.today().isoformat(),'seasons':sorted(p.stem for p in files),'source':'內政部實價登錄租賃資料','url':'https://plvr.land.moi.gov.tw/DownloadOpenData','license':'政府資料開放授權條款第 1 版','scope':'主要用途明示住宅，最近八季發布；非全部租賃市場','columns':['date','address','type','monthlyNtd','areaPing','floor','buildingType','tags']},'counties':[]}
    cmap={}; total=0
    for (county,district),values in sorted(districts.items()):
        rows=sorted(values.values(),key=lambda r:r[0],reverse=True); total+=len(rows)
        code=district_code(county,district)
        (out/(code+'.json')).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        cmap.setdefault(county,[]).append({'n':district,'f':code,'count':len(rows)})
    index['counties']=[{'n':k,'d':v} for k,v in cmap.items()];index['meta']['count']=total
    (out/'index.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print(f'Rental snapshots: {total} records, {len(districts)} districts, {sum(p.stat().st_size for p in out.glob("*.json"))} bytes. No downloads.')

if __name__=='__main__': build()
