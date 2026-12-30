# 中古屋（成屋買賣，六都）轉手配對驗證 → out/中古屋_轉手驗證.json、out/中古屋_轉手抽查20組.csv
import sqlite3, re, os, json, csv, collections, random, statistics as st, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from resale_common import *
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
con = sqlite3.connect(os.path.join(ROOT, "data", "presale.db")); con.row_factory = sqlite3.Row
rows = load_resale(con)
R = {"六都成屋買賣總筆數": con.execute("select count(*) from resale").fetchone()[0], "住宅房地交易筆數": len(rows)}
R["被剔除(特殊)筆數"] = sum(1 for r in rows if r["_fl"] & EXCL)
R["剔除後可用筆數"] = sum(1 for r in rows if not (r["_fl"] & EXCL))
R["預售屋分件登記筆數"] = sum(1 for r in rows if r["_fl"] & FL["預售屋分件"])
U = collections.defaultdict(list)
for r in rows: U[r["_ukey"]].append(r)
multi = {k: sorted(v, key=lambda r: (r["_ord"], r["rid"])) for k, v in U.items() if len(v) > 1}
R["戶數(推定)"] = len(U); R["出現2筆以上的戶"] = len(multi); R["涉及筆數"] = sum(len(v) for v in multi.values())
cat = collections.Counter(); pairs = []; pairs_pre = []
PRE = FL["預售屋分件"]
for k, v in multi.items():
    # 相鄰兩筆都當一組（同一戶連續轉手）
    for x, y in zip(v, v[1:]):
        fx, fy = x["_fl"], y["_fl"]
        if fy & EXCL: cat["後筆是特殊交易(親友/預售屋分件/標售等)"] += 1; continue
        pre_first = bool(fx & PRE) and not (fx & EXCL & ~PRE)
        if (fx & EXCL) and not pre_first: cat["前筆是特殊交易(親友/標售等)"] += 1; continue
        if not x["_price"] or not y["_price"]: cat["價格缺漏"] += 1; continue
        gap = y["_ord"] - x["_ord"]
        if gap == 0: cat["同日兩筆(可能不同戶或重複登錄)"] += 1; continue
        if gap < 45: cat["相隔不到45天(可能是不同戶)"] += 1; continue
        if pre_first: pairs_pre.append((x, y)); cat["預售屋→二手 候選"] += 1
        else: pairs.append((x, y)); cat["二手→二手 轉手候選"] += 1
R["配對分類"] = dict(cat); R["轉手候選組數"] = len(pairs); R["預售屋→二手候選組數"] = len(pairs_pre)
gs = [b["_price"] / a["_price"] - 1 for a, b in pairs]
yrs = [(b["_ord"] - a["_ord"]) / 365.25 for a, b in pairs]
R["轉手候選占可用筆數"] = round(2 * len(pairs) / R["剔除後可用筆數"], 4)
R["獲利率"] = {"中位": round(st.median(gs), 4), "賺(>1%)": sum(g > .01 for g in gs), "平(±1%)": sum(abs(g) <= .01 for g in gs), "賠(<-1%)": sum(g < -.01 for g in gs),
             "極端(|x|>100%)": sum(abs(g) > 1 for g in gs), "持有年數中位": round(st.median(yrs), 2), "年化中位": round(st.median([(1 + g) ** (1 / max(y, .25)) - 1 for g, y in zip(gs, yrs)]), 4)}
gp = [b["_price"] / a["_price"] - 1 for a, b in pairs_pre]; yp = [(b["_ord"] - a["_ord"]) / 365.25 for a, b in pairs_pre]
R["預售屋→二手"] = {"組數": len(gp), "獲利率中位": round(st.median(gp), 4), "賺(>1%)": sum(g > .01 for g in gp), "平(±1%)": sum(abs(g) <= .01 for g in gp), "賠(<-1%)": sum(g < -.01 for g in gp),
                  "極端(|x|>100%)": sum(abs(g) > 1 for g in gp), "持有年數中位": round(st.median(yp), 2)}
byc = collections.Counter(a["county"] for a, b in pairs); allc = collections.Counter(r["county"] for r in rows if not (r["_fl"] & EXCL))
R["各縣市候選"] = {c: [byc.get(c, 0), allc[c], round(2 * byc.get(c, 0) / allc[c], 4)] for c in allc}
R["同棟轉手建築數"] = len({bkey for bkey in (a["_bkey"] for a, b in pairs)})
bc = collections.Counter(a["_bkey"] for a, b in pairs); R["有≥3組候選的建築"] = sum(c >= 3 for c in bc.values())
# 價格合理性：同戶新價/舊價 極端比例、同一棟同層同面積但可能不同戶的風險估計
amb = 0
for k, v in U.items():
    pass
def tier(prs):
    hi = [(a, b) for a, b in prs if a["_unit_specific"] and b["_unit_specific"]]; lo = [p for p in prs if p not in hi]
    def sm(x):
        g = [b["_price"] / a["_price"] - 1 for a, b in x]
        return {"組數": len(x), "中位獲利率": round(st.median(g), 4) if g else None, "|價差|>40%占比": round(sum(abs(v) > .4 for v in g) / max(len(g), 1), 4)}
    return {"地址已含戶別(之N)或整棟": sm(hi), "只有門牌+樓層(同層同大小可能混淆)": sm(lo)}
R["可信度分層_二手→二手"] = tier(pairs); R["可信度分層_預售屋→二手"] = tier(pairs_pre)
R["推定同戶風險說明"] = "同棟同層、面積格局完全相同的不同戶會被誤認為同一戶；以『相隔不到45天』排除一部分"
random.seed(20261221); sam = random.sample(pairs, 20) + random.sample(pairs_pre, 10)
with open(os.path.join(ROOT, "out", "中古屋_轉手抽查20組.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["#", "地址", "層", "格局", "淨面積坪", "屋齡(完工年)", "前筆日期", "前筆房屋價萬", "後筆日期", "後筆房屋價萬", "相隔月", "價差%", "前備註", "後備註"])
    for i, (a, b) in enumerate(sam, 1):
        w.writerow([i, a["_addr"], a["移轉層次"], a["_lay"], a["_net"], a["建築完成年月"][:3], a["交易年月日"], round(a["_price"] / 1e4), b["交易年月日"], round(b["_price"] / 1e4),
                    round((b["_ord"] - a["_ord"]) / 30.4), round((b["_price"] / a["_price"] - 1) * 100, 1), a["備註"][:30], b["備註"][:30]])
json.dump(R, open(os.path.join(ROOT, "out", "中古屋_轉手驗證.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok")
