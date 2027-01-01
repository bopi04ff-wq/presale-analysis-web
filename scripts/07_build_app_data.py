# 產生網頁用資料：app/data/index.json（建案摘要）＋ app/data/<縣市代碼>.json（每行一個建案，含逐筆成交）
import sqlite3, json, os, hashlib, statistics as st, collections, datetime, re
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from summary_counts import unit_summary
from transaction_dates import valid_sale_rows, transaction_date
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "data"); os.makedirs(OUT, exist_ok=True)
con = sqlite3.connect(os.path.join(ROOT, "data", "presale.db")); con.row_factory = sqlite3.Row
rows, date_quality = valid_sale_rows(dict(r) for r in con.execute("select * from presale"))
print("presale date quality", date_quality)
stations = json.load(open(os.path.join(ROOT, "data", "mrt_stations.json"), encoding="utf-8"))
mrt_d = {(r["縣市"], r["區"]) for r in stations if r.get("區")}
def greg(d):
    day, reason = transaction_date(d)
    if reason: raise ValueError("Unvalidated sale date: " + reason)
    return day.year * 10000 + day.month * 100 + day.day
def completion_year(value):
    return int(value[:3]) if len(value) >= 6 and value[:3].isdigit() else (int(value[:2]) if len(value) == 5 and value[:2].isdigit() else None)
P = collections.defaultdict(list)
for r in rows: P[(r["county_code"], r["county"], r["鄉鎮市區"], r["建案名稱"])].append(r)
months = sorted({greg(r["交易年月日"]) // 100 for r in rows}); mi = {m: i for i, m in enumerate(months)}
shards = collections.defaultdict(list); index = []
for (cc, cn, d, name), rs in P.items():
    pid = hashlib.md5(("%s|%s|%s" % (cn, d, name)).encode()).hexdigest()[:8]
    out_rows = []; clean = []; cancel = 0
    for r in sorted(rs, key=lambda r: (r["交易年月日"], r["rid"] if "rid" in r else 0)):
        fl = flags(r); tp = f(r["總價元"]) or 0; pp = f(r["車位總價元"]) or 0
        u = f(r["單價元平方公尺"]); up = round(u * PING / 1e4, 1) if u and u > 0 else None
        net = round(((f(r["建物移轉總面積平方公尺"]) or 0) - (f(r["車位移轉總面積平方公尺"]) or 0)) / PING, 1)
        fv = floor_of(r["移轉層次"]); dong, hu = split_unit(r["棟及號"], fv)
        # 備註可能含個人資料；保留由原文計算的旗標，不發布原文。
        out_rows.append([greg(r["交易年月日"]), fv, dong, hu, round(tp / 1e4, 1), up, net,
                         "%s/%s/%s" % (r["建物現況格局-房"], r["建物現況格局-廳"], r["建物現況格局-衛"]), round(pp / 1e4), r["車位類別"], fl,
                         "", r["棟及號"], r["建物型態"], completion_year(r["建築完成年月"]), r["交易標的"], [r["season"], r["county_code"], r["編號"]], [r["土地位置建物門牌"], r["總價元"], r["單價元平方公尺"], r["建物移轉總面積平方公尺"], r["車位移轉總面積平方公尺"], r["車位總價元"], r["車位類別"], "", r["建物型態"], r["移轉層次"], r["建築完成年月"], r["交易標的"]]])
        if fl & 16: cancel += 1
        if not (fl & EXCLUDE_MASK): clean.append((greg(r["交易年月日"]) // 100, up))
    med = round(st.median(u for _, u in clean), 1) if clean else None
    series = None
    if len(rs) >= 10:
        by = collections.defaultdict(list)
        for m, u in clean: by[m].append(u)
        series = [None] * len(months)
        for m, v in by.items():
            if len(v) >= 3: series[mi[m]] = round(st.median(v), 1)
    addr = collections.Counter(r["土地位置建物門牌"] for r in rs).most_common(1)[0][0]
    ds = [x[0] for x in out_rows]
    completed_dates = [x[0] for x in out_rows if not (x[10] & FLAG["解約"])]
    index.append({"id": pid, "c": cc, "cn": cn, "d": d, "n": name, "t": len(rs), "k": len(clean), "m": med, "s": series, "x": cancel,
                  "lo": min(ds), "hi": max(ds), "latest": max(completed_dates) if completed_dates else None, "mrt": 1 if (cn, d) in mrt_d else 0, "a": addr,
                  "sc": unit_summary(out_rows, 5, 10, EXCLUDE_MASK)})
    shards[cc].append({"id": pid, "rows": out_rows})
for cc, ps in shards.items():
    with open(os.path.join(OUT, "%s.json" % cc), "w", encoding="utf-8") as fh:
        fh.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in ps) + "\n]\n")
counties = collections.Counter((p["c"], p["cn"]) for p in index)
meta = {"built": datetime.date.today().isoformat(), "months": months, "date_min": min(p["lo"] for p in index), "date_max": max(p["hi"] for p in index), "date_latest": max(p["latest"] for p in index if p["latest"] is not None), "total": len(rows), "projects": len(index),
        "counties": [{"c": c, "n": n, "k": k} for (c, n), k in sorted(counties.items(), key=lambda kv: -kv[1])],
        "flags": FLAG, "mask": EXCLUDE_MASK, "mrt_districts": len(mrt_d), "date_quality": date_quality}
with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as fh:
    fh.write(json.dumps({"meta": meta, "projects": index}, ensure_ascii=False, separators=(",", ":")))
tot = sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT))
print("projects", len(index), "files", len(os.listdir(OUT)), "bytes", tot)
