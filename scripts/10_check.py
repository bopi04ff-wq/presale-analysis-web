# 部署前檢查：資料筆數明顯異常就讓工作流程失敗，網站保留上一次的版本
import json, os, sys, datetime
from district_codes import district_code
from resale_coverage import coverage_errors, OPTIONAL_COUNTIES
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app", "data")
pre = json.load(open(os.path.join(APP, "index.json"), encoding="utf-8"))["meta"]
res = json.load(open(os.path.join(APP, "r", "index.json"), encoding="utf-8"))
dists = sum(len(c["d"]) for c in res["counties"])
checks = [("預售屋筆數", pre["total"], 60000), ("預售屋建案數", pre["projects"], 3000),
          ("中古屋筆數", res["meta"]["rows"], 220000), ("中古屋行政區數", dists, 300)]
bad = False
errors = coverage_errors(res['counties'])
print('中古屋縣市覆蓋（本島 19 縣市必備，離島可無成交）', '異常：' + '；'.join(errors) if errors else 'OK')
bad |= bool(errors)
for code, name in OPTIONAL_COUNTIES.items():
    if code not in {c['c'] for c in res['counties']}:
        print(name, '資料期間內沒有可列住宅成交（允許）')
deploy_bytes = sum(os.path.getsize(os.path.join(base, name)) for base, _, files in os.walk(os.path.dirname(APP)) for name in files)
size_ok = deploy_bytes < 500_000_000  # GitHub Pages 上限 1 GB，保留一半餘裕
print('部署總大小', deploy_bytes, 'bytes（上限 500 MB）', 'OK' if size_ok else '異常')
bad |= not size_ok
# Attribute snapshots must ship with a clean cloud checkout; history ZIPs are local only.
history_dir = os.path.join(ROOT, 'app', 'report-data', 'buildings')
try:
    history = json.load(open(os.path.join(history_dir, 'index.json'), encoding='utf-8'))
    history_ok = (history['schema'] == 1 and len(history['seasons']) >= 50
                  and history['fields'] == ['主要用途', '建物型態', '建築完成年月', '總樓層數', '移轉層次']
                  and len(history['districts']) >= 300
                  and all(os.path.isfile(os.path.join(history_dir, code + '.json.gz'))
                          for code in history['districts']))
except (OSError, ValueError, KeyError, TypeError):
    history_ok = False
print('雲端可用歷史屬性索引（不需 raw/history）', 'OK' if history_ok else '缺漏')
bad |= not history_ok
codes = [d["f"] for c in res["counties"] for d in c["d"]]
stable_codes = all(d["f"] == district_code(c["n"], d["n"]) for c in res["counties"] for d in c["d"])
stable_codes = stable_codes and len(codes) == len(set(codes))
print("行政區固定代碼", "OK" if stable_codes else "異常")
bad |= not stable_codes
for county in res["counties"]:
    filename = os.path.join(APP, "r", "search-" + county["c"] + ".json")
    try:
        with open(filename, encoding="utf-8") as fh:
            entries = json.load(fh)
        districts = {d["f"] for d in county["d"]}
        valid = (isinstance(entries, list) and len(entries) == sum(d["b"] for d in county["d"])
                 and all(isinstance(row, list) and len(row) == 8 and row[0] in districts and isinstance(row[7], dict) for row in entries)
                 and len({(row[0], row[1]) for row in entries}) == len(entries))
    except (OSError, ValueError, TypeError, IndexError):
        valid = False
    print(county["n"], "門牌搜尋索引", "OK" if valid else "異常")
    bad |= not valid
for name, v, lo in checks:
    print(name, v, "（下限 %d）" % lo, "OK" if v >= lo else "異常")
    bad |= v < lo
if bad: sys.exit(1)
os.makedirs(os.path.join(ROOT, "status"), exist_ok=True)
with open(os.path.join(ROOT, "status", "last_update.txt"), "w", encoding="utf-8") as fh:
    fh.write("%s 預售屋 %d 筆、中古屋 %d 筆\n" % (datetime.date.today().isoformat(), pre["total"], res["meta"]["rows"]))
