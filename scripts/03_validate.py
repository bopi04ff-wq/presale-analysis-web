# 驗證腳本：欄位盤點、驗證一~五、地圖資料盤點。結果寫到 out/（JSON + CSV），報告由此數字撰寫。
import sqlite3, re, json, os, csv, collections, statistics as st, random
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out"); os.makedirs(OUT, exist_ok=True)
con = sqlite3.connect(os.path.join(ROOT, "data", "presale.db")); con.row_factory = sqlite3.Row
PING = 3.305785
R = {}                                   # 全部結果

def f(x):
    try: return float(x)
    except: return None
CN = {"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9}
def cn2int(s):
    if not s: return None
    if "百" in s:
        a, b = s.split("百", 1); return (CN.get(a, 1) * 100) + (cn2int(b) or 0)
    if "十" in s:
        a, b = s.split("十", 1); return CN.get(a, 1) * 10 + CN.get(b, 0)
    return CN.get(s)
def floor_of(s):
    m = re.fullmatch(r"(地下)?([一二三四五六七八九十百]+)層", s or "")
    if m and not m.group(1): return cn2int(m.group(2))
    return None
def ym(d):
    return int(d[:3]) + 1911, int(d[3:5])
rows = [dict(r) for r in con.execute("select rowid rid,* from presale")]
N = len(rows); R["總筆數"] = N
R["各季筆數"] = dict(con.execute("select season,count(*) from presale group by 1 order by 1").fetchall())

# ---------- 2 欄位盤點 ----------
cols = [r[1] for r in con.execute("pragma table_info(presale)")][3:]
inv = []
for c in cols:
    miss = sum(1 for r in rows if (r[c] or "").strip() == "")
    inv.append({"欄位": c, "缺值筆數": miss, "缺值比例": round(miss / N, 4), "相異值數": len({r[c] for r in rows})})
R["欄位盤點"] = inv
with open(os.path.join(OUT, "欄位盤點.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(inv[0])); w.writeheader(); w.writerows(inv)
# 欄位定義檢查：單價是否 = (總價-車位價)/(建物面積-車位面積)
ok = tot = 0
for r in rows:
    tp, pp, a, pa, u = f(r["總價元"]), f(r["車位總價元"]) or 0, f(r["建物移轉總面積平方公尺"]), f(r["車位移轉總面積平方公尺"]) or 0, f(r["單價元平方公尺"])
    if u and tp and a and a - pa > 0:
        tot += 1
        if abs((tp - pp) / (a - pa) - u) / u < 0.01: ok += 1
R["單價公式吻合"] = {"可檢查": tot, "吻合": ok, "比例": round(ok / tot, 4)}

# ---------- 4 驗證二：特殊交易 ----------
def flags(r):
    b, bn, ft = r["備註"], r["棟及號"], r["建物型態"]
    fl = {}
    fl["親友特殊關係"] = "親友、員工、共有人或其他特殊關係間之交易" in b
    fl["店面"] = ft.startswith("店面") or "店" in bn or bool(re.search("店面|店鋪", b))
    fl["一樓"] = bool(re.match(r"^(一二|一\.二|一層|一樓|1)", r["移轉層次"]))    # 一層、1F+2F、1~3樓 等；不含「十一層」
    fl["車位單賣"] = r["交易標的"] == "車位"
    fl["解約"] = r["解約情形"] != "" or bool(re.search("解約|解除|撤銷", b))
    fl["安置住宅"] = "安置住宅" in b
    fl["含裝潢家具家電"] = "非屬預售屋價格之費用" in b
    fl["建商與地主間"] = "建商與地主" in b
    u = f(r["單價元平方公尺"]); fl["單價缺漏"] = not (u and u > 0)
    return fl
FL = ["親友特殊關係", "店面", "一樓", "車位單賣", "解約", "安置住宅", "含裝潢家具家電", "建商與地主間", "單價缺漏"]
for r in rows: r["_fl"] = flags(r); r["_clean"] = not any(r["_fl"][k] for k in FL)
cnt = {k: sum(r["_fl"][k] for r in rows) for k in FL}
R["特殊交易筆數"] = cnt
R["任一特殊"] = sum(1 for r in rows if not r["_clean"])
R["店面細項"] = {"建物型態=店面": sum(r["建物型態"].startswith("店面") for r in rows), "棟及號含店": sum("店" in r["棟及號"] for r in rows),
              "備註提及店面": sum(bool(re.search("店面|店鋪", r["備註"])) for r in rows)}
R["店面_型態與棟號一致"] = sum(1 for r in rows if r["建物型態"].startswith("店面") and "店" in r["棟及號"])
R["一樓細項"] = {"移轉層次=一層": sum(r["移轉層次"] == "一層" for r in rows), "其他寫法(含1F+2F、一二樓等)": sum(1 for r in rows if r["_fl"]["一樓"] and r["移轉層次"] != "一層"),
              "移轉層次=全": sum(r["移轉層次"] in ("全", "全部") for r in rows)}
R["移轉層次全_型態"] = collections.Counter(r["建物型態"] for r in rows if r["移轉層次"] == "全").most_common(5)
R["移轉層次可解析樓層比例"] = round(sum(floor_of(r["移轉層次"]) is not None for r in rows) / N, 4)
R["解約_全部vs部分"] = collections.Counter(("部分" if "部分" in r["解約情形"] else "全部") for r in rows if r["解約情形"])
R["解約_備註補充"] = sum(1 for r in rows if r["解約情形"] == "" and r["_fl"]["解約"])
R["車位單賣_是否同時有建物面積"] = sum(1 for r in rows if r["_fl"]["車位單賣"] and (f(r["建物移轉總面積平方公尺"]) or 0) > (f(r["車位移轉總面積平方公尺"]) or 0) + 0.01)
R["備註有內容但未被辨識"] = sum(1 for r in rows if r["備註"] and not any(r["_fl"][k] for k in FL))
R["備註有內容"] = sum(1 for r in rows if r["備註"])
R["乾淨筆數"] = sum(r["_clean"] for r in rows)

# ---------- 建案鍵 ----------
def pkey(r): return (r["county"], r["鄉鎮市區"], r["建案名稱"])
P = collections.defaultdict(list)
for r in rows: P[pkey(r)].append(r)
R["建案數"] = len(P)
sizes = [len(v) for v in P.values()]
R["建案規模"] = {"≥30筆": sum(s >= 30 for s in sizes), "≥10筆": sum(s >= 10 for s in sizes), "1~9筆": sum(s < 10 for s in sizes), "≥30筆的成交佔比": round(sum(s for s in sizes if s >= 30) / N, 4)}
R["同名建案跨區"] = sum(1 for n, c in collections.Counter(k[2] for k in P).items() if c > 1)

# ---------- 3 驗證一：價格走勢 ----------
def monthly(rs):
    m = collections.defaultdict(list)
    for r in rs: m[ym(r["交易年月日"])].append(f(r["單價元平方公尺"]) * PING / 10000)
    return {k: (len(v), round(st.median(v), 1)) for k, v in sorted(m.items())}
trend_info = {}
for k, v in P.items():
    if len(v) < 30: continue
    cl = [r for r in v if r["_clean"]]
    mm = monthly(cl)
    trend_info[k] = {"筆": len(v), "乾淨筆": len(cl), "有資料月": len(mm), "月≥3筆": sum(1 for c, _ in mm.values() if c >= 3), "月": mm}
R["走勢_≥30筆建案數"] = len(trend_info)
R["走勢_可畫(月≥3筆 ≥6個月)"] = sum(1 for t in trend_info.values() if t["月≥3筆"] >= 6)
R["走勢_勉強(月≥3筆 3~5個月)"] = sum(1 for t in trend_info.values() if 3 <= t["月≥3筆"] < 6)
R["走勢_不足(月≥3筆 <3個月)"] = sum(1 for t in trend_info.values() if t["月≥3筆"] < 3)
# 挑 3 個：不同縣市、月≥3筆最多
pick, used = [], set()
for k, t in sorted(trend_info.items(), key=lambda kv: -kv[1]["月≥3筆"]):
    if k[0] in used: continue
    pick.append(k); used.add(k[0])
    if len(pick) == 3: break
R["走勢_範例"] = {"%s %s %s" % k: {"總筆": trend_info[k]["筆"], "乾淨筆": trend_info[k]["乾淨筆"], "月≥3筆": trend_info[k]["月≥3筆"],
                                  "每月": {"%d-%02d" % ym_: v for ym_, v in trend_info[k]["月"].items()}} for k in pick}
with open(os.path.join(OUT, "驗證一_每月單價範例.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["建案", "縣市", "區", "年月", "乾淨成交筆數", "單價中位數(萬/坪)"])
    for k in pick:
        for (y, m_), (c, med) in trend_info[k]["月"].items(): w.writerow([k[2], k[0], k[1], "%d-%02d" % (y, m_), c, med])
# 全部≥30筆建案的涵蓋月份
R["走勢_8季總月數"] = len({ym(r["交易年月日"]) for r in rows})

# ---------- 5 驗證三：每戶銷售表 ----------
def dong(bn):
    m = re.match(r"^(.+?)棟", bn); return m.group(1) if m else ""
usable = []; table_stat = []
for k, v in P.items():
    n = len(v)
    fl_ok = sum(floor_of(r["移轉層次"]) is not None for r in v) / n
    u = collections.Counter((dong(r["棟及號"]), r["棟及號"], r["移轉層次"]) for r in v)
    dup = sum(c - 1 for c in u.values())            # 同一戶出現多筆（多為重賣/補登）
    table_stat.append((k, n, fl_ok, dup / n, sum(1 for r in v if dong(r["棟及號"]))/n))
def is_usable(n, fo, dr): return n >= 10 and fo >= 0.9 and dr <= 0.05
U = [t for t in table_stat if is_usable(t[1], t[2], t[3])]
U30 = [t for t in table_stat if t[1] >= 30]
R["銷售表"] = {"建案總數": len(table_stat),
    "≥10筆建案": sum(t[1] >= 10 for t in table_stat),
    "可用建案(≥10筆,樓層可解析≥90%,重複戶≤5%)": len(U),
    "可用占≥10筆建案": round(len(U) / max(1, sum(t[1] >= 10 for t in table_stat)), 4),
    "可用建案涵蓋成交筆數占比": round(sum(t[1] for t in U) / N, 4),
    "≥30筆建案數": len(U30), "≥30筆中可用": sum(is_usable(t[1], t[2], t[3]) for t in U30),
    "全部筆數棟及號有值": 1.0, "棟及號含明確『棟』字筆數占比": round(sum(bool(dong(r["棟及號"])) for r in rows) / N, 4),
    "樓層不可解析的筆數占比": round(1 - R["移轉層次可解析樓層比例"], 4)}
# 範例：挑一個可用且最大的建案
ex = max((t for t in U if t[1] <= 400), key=lambda t: t[1])
exk = ex[0]; R["銷售表_範例建案"] = "%s %s %s (%d筆)" % (exk[0], exk[1], exk[2], ex[1])
with open(os.path.join(OUT, "驗證三_銷售表範例.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["建案", "棟", "樓層", "棟及號", "交易年月", "總價(萬)", "單價(萬/坪)", "備註"])
    for r in sorted(P[exk], key=lambda r: (dong(r["棟及號"]), -(floor_of(r["移轉層次"]) or 0), r["棟及號"])):
        w.writerow([exk[2], dong(r["棟及號"]), floor_of(r["移轉層次"]), r["棟及號"], "%d-%02d" % ym(r["交易年月日"]),
                    round(f(r["總價元"]) / 10000), round(f(r["單價元平方公尺"] or 0) * PING / 10000, 1), r["備註"][:40]])
# 銷售表範例的樓層×戶矩陣太大，檔案自己看。

# ---------- 6 驗證四：同一戶轉手配對 ----------
U_ = collections.defaultdict(list)
for r in rows: U_[pkey(r) + (r["棟及號"], r["移轉層次"])].append(r)
multi = {k: sorted(v, key=lambda r: (r["交易年月日"], r["rid"])) for k, v in U_.items() if len(v) > 1}
R["配對"] = {"戶(建案+棟及號+層)總數": len(U_), "出現2筆以上的戶": len(multi), "涉及筆數": sum(len(v) for v in multi.values()),
           "占全部筆數": round(sum(len(v) for v in multi.values()) / N, 4)}
def net(r): return round((f(r["建物移轉總面積平方公尺"]) or 0) - (f(r["車位移轉總面積平方公尺"]) or 0), 2)
def lay(r): return (r["建物現況格局-房"], r["建物現況格局-廳"], r["建物現況格局-衛"])
def hprice(r):                         # 不含車位的房屋價格
    return (f(r["總價元"]) or 0) - (f(r["車位總價元"]) or 0)
cat = collections.Counter(); cand = []
for k, v in multi.items():
    a, b = v[0], v[-1]
    if len(v) > 2: cat["同戶3筆以上"] += 1
    if a["_fl"]["解約"] and not b["_fl"]["解約"]: cat["前筆已解約→再賣(不是轉手)"] += 1; continue
    if a["_fl"]["解約"] or b["_fl"]["解約"]: cat["其他含解約"] += 1; continue
    if re.search(r"加購車位|更正|補登|原11", b["備註"]) : cat["後筆備註為加購車位/更正(不是轉手)"] += 1; continue
    if a["交易年月日"] == b["交易年月日"]: cat["同日兩筆(多為重複登錄)"] += 1; continue
    if net(a) != net(b) or lay(a) != lay(b): cat["面積或格局不同(不確定同戶)"] += 1; continue
    if hprice(a) <= 0 or hprice(b) <= 0 or a["_fl"]["親友特殊關係"] or b["_fl"]["親友特殊關係"]: cat["價格缺漏或親友交易"] += 1; continue
    cand.append((a, b)); cat["轉手候選(同戶、同淨面積、同格局、不同日、非解約)"] += 1
R["配對"]["分類"] = dict(cat)
R["配對"]["轉手候選"] = len(cand)
R["配對"]["轉手候選占全部戶"] = round(len(cand) / len(U_), 5)
R["配對"]["轉手候選涉及筆數占全部筆數"] = round(2 * len(cand) / N, 5)
def gain(a, b):
    pa, pb = hprice(a), hprice(b)
    return pb / pa - 1
gs = [gain(a, b) for a, b in cand]
def days(a, b):
    from datetime import date
    f_ = lambda d: date(int(d[:3]) + 1911, int(d[3:5]), int(d[5:7]))
    return (f_(b["交易年月日"]) - f_(a["交易年月日"])).days
ds = [days(a, b) for a, b in cand]
R["配對"]["獲利率"] = {"中位": round(st.median(gs), 4), "賺": sum(g > 0.005 for g in gs), "平": sum(abs(g) <= 0.005 for g in gs), "賠": sum(g < -0.005 for g in gs),
                    "極端(|x|>50%)": sum(abs(g) > 0.5 for g in gs), "前後相隔天數中位": st.median(ds)}
# 抽 20 組檢查
random.seed(20261219)
sam = random.sample(cand, min(20, len(cand)))
with open(os.path.join(OUT, "驗證四_抽查20組.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["#", "建案", "縣市區", "棟及號", "層", "前筆日期", "前筆總價萬", "前筆淨面積", "前筆格局", "前筆備註", "後筆日期", "後筆總價萬", "後筆淨面積", "後筆格局", "後筆備註", "相隔天", "房屋價差%"])
    for i, (a, b) in enumerate(sam, 1):
        w.writerow([i, a["建案名稱"], a["county"] + a["鄉鎮市區"], a["棟及號"], a["移轉層次"], a["交易年月日"], round(hprice(a) / 1e4), net(a), "/".join(lay(a)), a["備註"][:40],
                    b["交易年月日"], round(hprice(b) / 1e4), net(b), "/".join(lay(b)), b["備註"][:40], days(a, b), round(gain(a, b) * 100, 1)])
cand_projects = collections.Counter(pkey(a) for a, b in cand)
R["配對"]["有候選的建案數"] = len(cand_projects)
R["配對"]["建案候選≥3組"] = sum(c >= 3 for c in cand_projects.values()); R["配對"]["建案候選≥5組"] = sum(c >= 5 for c in cand_projects.values())
R["配對"]["建案候選≥10組"] = sum(c >= 10 for c in cand_projects.values())
R["配對"]["候選集中度_前5建案"] = [("%s %s" % (k[1], k[2]), c) for k, c in cand_projects.most_common(5)]

# ---------- 7 驗證五：社區比較 ----------
cmp_ = []
for k, v in P.items():
    cl = [r for r in v if r["_clean"]]
    if len(cl) >= 10:
        cmp_.append((k, len(cl), st.median(f(r["單價元平方公尺"]) * PING / 10000 for r in cl)))
R["社區比較"] = {"可算中位單價建案(乾淨≥10筆)": len(cmp_), "占≥10筆建案": round(len(cmp_) / max(1, R["建案規模"]["≥10筆"]), 4),
              "中位獲利率可算(候選≥3組)": R["配對"]["建案候選≥3組"], "中位獲利率可算(候選≥5組)": R["配對"]["建案候選≥5組"]}
with open(os.path.join(OUT, "驗證五_社區比較.csv"), "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh); w.writerow(["縣市", "區", "建案", "乾淨成交筆數", "中位單價(萬/坪)", "轉手候選組數", "轉手獲利率中位%"])
    cg = collections.defaultdict(list)
    for a, b in cand: cg[pkey(a)].append(gain(a, b))
    for k, n, med in sorted(cmp_, key=lambda t: -t[1]):
        g = cg.get(k, []); w.writerow([k[0], k[1], k[2], n, round(med, 1), len(g), round(st.median(g) * 100, 1) if len(g) >= 3 else ""])

# ---------- 8 地圖資料盤點 ----------
def addr_type(a):
    if re.search(r"\d+(之\d+)?號", a.replace("地號", "")) and not re.search(r"地號", a) : return "有門牌號碼"
    if re.search(r"地號|段.*\d", a): return "只有地號/段"
    if re.search(r"與|交叉|口|X|＆|及", a): return "路口/兩路之間"
    return "只有路名或區"
at = collections.Counter(addr_type(r["土地位置建物門牌"]) for r in rows)
R["地址"] = {k: round(v / N, 4) for k, v in at.items()}
ptype = collections.Counter()
for k, v in P.items():
    ts = {addr_type(r["土地位置建物門牌"]) for r in v}
    ptype["有門牌" if "有門牌號碼" in ts else ("路口" if "路口/兩路之間" in ts else ("地號" if "只有地號/段" in ts else "只有路名"))] += 1
R["地址_建案層級"] = {k: round(v / len(P), 4) for k, v in ptype.items()}
R["地址_範例"] = [r["土地位置建物門牌"] for r in random.Random(1).sample(rows, 12)]
R["座標欄位"] = [c for c in cols if re.search("座標|經度|緯度|經緯|lat|lon|X座標|Y座標", c, re.I)]
ld = con.execute("select count(*), sum(case when trim(地號)<>'' then 1 else 0 end) from land").fetchone()
R["土地檔"] = {"筆數": ld[0], "有地號": ld[1]}
ids = {r[0] for r in con.execute("select distinct 編號 from land where trim(地號)<>''")}
R["有地號的成交占比"] = round(sum(r.get("編號") in ids for r in rows) / N, 4)
R["土地檔_範例"] = [tuple(x) for x in con.execute("select county,土地位置,地號 from land where trim(地號)<>'' limit 4")]
metro = {"臺北市", "新北市", "桃園市", "臺中市", "高雄市"}
R["有捷運縣市占比"] = {"成交筆": round(sum(r["county"] in metro for r in rows) / N, 4), "建案": round(sum(k[0] in metro for k in P) / len(P), 4)}
R["縣市筆數"] = collections.Counter(r["county"] for r in rows).most_common()
json.dump(R, open(os.path.join(OUT, "results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=str)
pass
