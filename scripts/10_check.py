# 部署前檢查：資料筆數明顯異常就讓工作流程失敗，網站保留上一次的版本
import json, os, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, "app", "data")
pre = json.load(open(os.path.join(APP, "index.json"), encoding="utf-8"))["meta"]
res = json.load(open(os.path.join(APP, "r", "index.json"), encoding="utf-8"))
dists = sum(len(c["d"]) for c in res["counties"])
checks = [("預售屋筆數", pre["total"], 60000), ("預售屋建案數", pre["projects"], 3000),
          ("中古屋筆數", res["meta"]["rows"], 140000), ("中古屋行政區數", dists, 140)]
bad = False
for name, v, lo in checks:
    print(name, v, "（下限 %d）" % lo, "OK" if v >= lo else "異常")
    bad |= v < lo
if bad: sys.exit(1)
os.makedirs(os.path.join(ROOT, "status"), exist_ok=True)
with open(os.path.join(ROOT, "status", "last_update.txt"), "w", encoding="utf-8") as fh:
    fh.write("%s 預售屋 %d 筆、中古屋 %d 筆\n" % (datetime.date.today().isoformat(), pre["total"], res["meta"]["rows"]))
