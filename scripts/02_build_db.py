# 把 8 季預售屋 CSV 合併成 SQLite：data/presale.db（原始檔不動）
import csv, glob, os, sqlite3, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT = os.path.join(ROOT, "raw_extracted"); DB = os.path.join(ROOT, "data", "presale.db")
os.makedirs(os.path.dirname(DB), exist_ok=True)
FINAL = DB; DB = DB + ".new"          # 先建在暫存檔，成功才取代，避免半途失敗毀掉舊資料庫
if os.path.exists(DB): os.remove(DB)
con = sqlite3.connect(DB)
def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    return rows[0], rows[2:]          # 第 1 列中文欄名、第 2 列英文欄名略過
def county_map(season):
    m = {}
    with open(os.path.join(EXT, season, "manifest.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["name"].endswith("_lvr_land_b.csv"):
                m[r["name"][0]] = r["description"].replace("預售屋買賣", "")
    return m
def make(table, cols):
    con.execute("CREATE TABLE %s (season TEXT, county_code TEXT, county TEXT, %s)" %
                (table, ",".join('"%s"' % c for c in cols)))
tables = {}
# 舊季度解壓目錄可留存，但不再進入最近 8 季的資料庫。
season_dirs = sorted(p for p in glob.glob(os.path.join(EXT, "*"))
                     if os.path.isdir(p) and re.fullmatch(r'\d{3}S[1-4]', os.path.basename(p)))[-8:]
for sdir in season_dirs:
    season = os.path.basename(sdir); cm = county_map(season)
    for kind, tname in (("_lvr_land_b.csv", "presale"), ("_lvr_land_b_park.csv", "park"), ("_lvr_land_b_land.csv", "land")):
        for p in sorted(glob.glob(os.path.join(sdir, "*" + kind))):
            code = os.path.basename(p)[0]
            hdr, rows = read(p)
            if tname not in tables: make(tname, hdr); tables[tname] = hdr
            assert hdr == tables[tname], (p, hdr)
            con.executemany("INSERT INTO %s VALUES (%s)" % (tname, ",".join("?" * (len(hdr) + 3))),
                            [[season, code, cm.get(code, code)] + [(x.strip() if x is not None else None) for x in r] for r in rows if len(r) == len(hdr)])
# 中古屋（成屋買賣，全台）
for sdir in season_dirs:
    season = os.path.basename(sdir); cm = {}
    with open(os.path.join(sdir, "manifest.csv"), encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            if r["name"].endswith("_lvr_land_a.csv"): cm[r["name"][0]] = r["description"].replace("不動產買賣", "")
    for p in sorted(glob.glob(os.path.join(sdir, "?_lvr_land_a.csv"))):
        code = os.path.basename(p)[0]; hdr, rows = read(p)
        if "resale" not in tables: make("resale", hdr); tables["resale"] = hdr
        assert hdr == tables["resale"], (p, hdr)
        con.executemany("INSERT INTO resale VALUES (%s)" % ",".join("?" * (len(hdr) + 3)),
                        [[season, code, cm.get(code, code)] + [x.strip() for x in r] for r in rows if len(r) == len(hdr)])
con.execute("CREATE INDEX i_pre_id ON presale(編號)"); con.execute("CREATE INDEX i_park_id ON park(編號)")
con.commit(); con.close()
os.replace(DB, FINAL)
con = sqlite3.connect(FINAL)
for t in tables: print(t, con.execute("SELECT COUNT(*) FROM %s" % t).fetchone()[0])
print(con.execute("SELECT season,COUNT(*) FROM presale GROUP BY season").fetchall())
