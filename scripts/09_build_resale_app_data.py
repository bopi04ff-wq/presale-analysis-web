# 中古屋（全台）網頁資料：app/data/r/index.json（縣市→行政區摘要）＋ app/data/r/d_<固定代碼>.json（每行一棟建築，含逐筆成交與轉手配對）
import sqlite3, json, os, sys, shutil, collections, hashlib, statistics as st, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from resale_common import *
from common import floor_of
from district_codes import district_code
from summary_counts import unit_summary
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("RESALE_OUTPUT") or os.path.join(ROOT, "app", "data", "r")
if not os.environ.get("RESALE_OUTPUT"):
    shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
con = sqlite3.connect(os.path.join(ROOT, "data", "presale.db")); con.row_factory = sqlite3.Row
date_quality = {}
allrows = load_resale(con, date_quality)
print("resale date quality", date_quality)
rows = [r for r in allrows if not (r["_fl"] & FL["預售屋分件"]) and not (r["_fl"] & FL["僅車位"])]   # 預售屋首次登記不是中古交易，不放進行情
TYPE = {"住宅大樓(11層含以上有電梯)": "大樓", "華廈(10層含以下有電梯)": "華廈", "公寓(5樓含以下無電梯)": "公寓", "透天厝": "透天", "套房(1房1廳1衛)": "套房", "其他": "其他", "辦公商業大樓": "辦公商業大樓", "工廠": "工廠", "廠辦": "廠辦", "店面(店舖)": "店面", "店面(店鋪)": "店面"}
# 圖表月份依資料自動決定：最後一個有 100 筆以上的月份往前共 32 個月
_mc = collections.Counter(r["_d"].year * 100 + r["_d"].month for r in rows)
M1 = max(k for k, v in _mc.items() if v >= 100)
_t = (M1 // 100) * 12 + (M1 % 100 - 1)
months = [(x // 12) * 100 + x % 12 + 1 for x in range(_t - 31, _t + 1)]
mi = {x: i for i, x in enumerate(months)}
def by(r): 
    s = r["建築完成年月"]; return int(s[:3]) if len(s) >= 6 and s[:3].isdigit() else (int(s[:2]) if len(s) == 5 and s[:2].isdigit() else None)
def gd(d): return d.year * 10000 + d.month * 100 + d.day
# 預售屋首次登記 → 第一次一般轉手（兩筆都需乾淨，前筆只能帶「預售屋分件」旗標）
PREF = FL["預售屋分件"]; PP = collections.defaultdict(list)
_U = collections.defaultdict(list)
for r in allrows: _U[r["_ukey"]].append(r)
for k, v in _U.items():
    v.sort(key=lambda r: (r["_ord"], r["rid"]))
    for a, b in zip(v, v[1:]):
        if not (a["_fl"] & PREF) or (a["_fl"] & EXCL & ~PREF) or (b["_fl"] & EXCL) or not a["_price"] or not b["_price"] or b["_ord"] - a["_ord"] < 45: continue
        PP[(a["county_code"], a["county"], a["鄉鎮市區"], a["_bkey"])].append([gd(a["_d"]), round(a["_price"] / 1e4), gd(b["_d"]), round(b["_price"] / 1e4),
            1 if (a["_unit_specific"] and b["_unit_specific"]) else 0, floor_of(b["移轉層次"]) if b["移轉層次"] not in ("全", "全部") else 0, b["_rest"][:14], b["_net"], b["_lay"]])
B = collections.defaultdict(list)
for r in rows: B[(r["county_code"], r["county"], r["鄉鎮市區"], r["_bkey"])].append(r)
D = collections.defaultdict(list)                    # (cc, county, district) -> buildings
for (cc, cn, d, bk), rs in B.items(): D[(cc, cn, d)].append((bk, rs))
index = {"meta": {"built": datetime.date.today().isoformat(), "months": months, "date_min": gd(min(r["_d"] for r in rows)), "date_max": gd(max(r["_d"] for r in rows)), "excl": EXCL, "flags": FL}, "counties": []}
cmap = collections.OrderedDict()
search = collections.defaultdict(list)
tot_rows = 0
used_district_codes = set()
for (cc, cn, d), blds in sorted(D.items(), key=lambda kv: (kv[0][0], -sum(len(b[1]) for b in kv[1]))):
    ci = cmap.setdefault(cc, {"c": cc, "n": cn, "d": []})
    fid = district_code(cn, d)
    if fid in used_district_codes:
        raise ValueError("DUPLICATE_DISTRICT_CODE: " + fid)
    used_district_codes.add(fid)
    lines = []; allclean = collections.defaultdict(list); n_all = 0; n_clean = 0; pairs_n = 0
    for bk, rs in sorted(blds, key=lambda b: -len(b[1])):
        rs.sort(key=lambda r: (r["_ord"], r["rid"]))
        out_rows = []; cl = []
        for r in rs:
            up = comparable_unit(r)
            fl = r["_fl"]; fv = floor_of(r["移轉層次"]); fv = 0 if r["移轉層次"] in ("全", "全部") else fv
            # 備註可能含個人資料；保留由原文計算的旗標，不發布原文。
            out_rows.append([gd(r["_d"]), fv, round((f(r["總價元"]) or 0) / 1e4), up, r["_net"], r["_lay"], round((f(r["車位總價元"]) or 0) / 1e4), by(r), fl, "", r["_rest"][:14], TYPE.get(r["建物型態"], ""), r["交易標的"], [r["season"], r["county_code"], r["編號"]], [r["土地位置建物門牌"], r["總價元"], r["單價元平方公尺"], r["建物移轉總面積平方公尺"], r["車位移轉總面積平方公尺"], r["車位總價元"], r["車位類別"], "", r["建物型態"], r["移轉層次"], r["建築完成年月"], r["交易標的"]], r.get("總樓層數", ""), r.get("主要用途", "")])
            if not (fl & EXCL):
                cl.append(up); n_clean += 1
                mm = r["_d"].year * 100 + r["_d"].month
                if mm in mi: allclean[mm].append(up)
        n_all += len(rs)
        # 轉手配對（二手→二手）
        U = collections.defaultdict(list)
        for r in rs: U[r["_ukey"]].append(r)
        prs = []
        for k, v in U.items():
            for a, b in zip(v, v[1:]):
                if (a["_fl"] | b["_fl"]) & EXCL or not a["_price"] or not b["_price"]: continue
                if b["_ord"] - a["_ord"] < 45: continue
                prs.append([gd(a["_d"]), round(a["_price"] / 1e4), gd(b["_d"]), round(b["_price"] / 1e4), 1 if (a["_unit_specific"] and b["_unit_specific"]) else 0,
                            floor_of(a["移轉層次"]) if a["移轉層次"] not in ("全", "全部") else 0, a["_rest"][:14], a["_net"], a["_lay"]])
        pairs_n += len(prs)
        ages = [by(r) for r in rs if by(r)]
        qs = PP.get((cc, cn, d, bk), []); pairs_n += len(qs)
        lines.append({"id": hashlib.md5(("%s|%s|%s" % (cn, d, bk)).encode("utf-8")).hexdigest()[:8], "q": qs, "a": bk[len(cn) + len(d):] if bk.startswith(cn + d) else bk, "t": len(rs), "k": len([x for x in cl if x is not None]), "m": round(st.median([x for x in cl if x]), 1) if [x for x in cl if x] else None,
                      "by": int(st.median(ages)) if ages else None, "ty": collections.Counter(TYPE.get(r["建物型態"], "") for r in rs).most_common(1)[0][0], "p": prs, "r": out_rows,
                      "sc": unit_summary(out_rows, 3, 8, EXCL, positive_only=True)})
    search[cc].extend([[fid, b["id"], b["a"], b["ty"], b["by"], b["m"], b["k"], b["sc"]] for b in lines])
    tot_rows += n_all
    with open(os.path.join(OUT, fid + ".json"), "w", encoding="utf-8") as fh:
        fh.write("[\n" + ",\n".join(json.dumps(l, ensure_ascii=False, separators=(",", ":")) for l in lines) + "\n]\n")
    ser = [None] * len(months); cnt = [0] * len(months)
    for mm, v in allclean.items():
        v = [x for x in v if x]; cnt[mi[mm]] = len(v)
        if len(v) >= 5: ser[mi[mm]] = round(st.median(v), 1)
    allv = [x for v in allclean.values() for x in v if x]
    district_rows = [r for b in lines for r in b["r"] if r[0] // 100 in mi]
    ci["d"].append({"n": d, "f": fid, "t": n_all, "k": n_clean, "b": len(lines), "m": round(st.median(allv), 1) if allv else None, "s": ser, "c": cnt, "p": pairs_n,
                    "sc": unit_summary(district_rows, 3, 8, EXCL, positive_only=True)})
index["counties"] = list(cmap.values())
index["meta"]["rows"] = tot_rows
index["meta"]["date_quality"] = date_quality
for cc, entries in search.items():
    # 舊版網址保留，避免已開啟舊版頁面的使用者遇到欄位格式不相容。
    with open(os.path.join(OUT, "search-" + cc + ".json"), "w", encoding="utf-8") as fh:
        json.dump(entries, fh, ensure_ascii=False, separators=(",", ":"))
    compact = [entry[:7] + [[entry[7]["included"], entry[7]["excluded"], entry[7]["missing"], entry[7]["reasons"]]] for entry in entries]
    with open(os.path.join(OUT, "search-v2-" + cc + ".json"), "w", encoding="utf-8") as fh:
        json.dump(compact, fh, ensure_ascii=False, separators=(",", ":"))
json.dump(index, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
tot = sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT))
print("districts", sum(len(c["d"]) for c in index["counties"]), "rows", tot_rows, "files", len(os.listdir(OUT)), "bytes", tot, "max", max(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT)))
