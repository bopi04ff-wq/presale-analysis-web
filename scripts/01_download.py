# 下載內政部實價登錄「預售屋」最近 8 季（全縣市），保留原始 zip。
# 資料來源：內政部不動產成交案件實價登錄 https://plvr.land.moi.gov.tw/DownloadOpenData
# 授權：政府資料開放授權條款第 1 版（可商用，須標示出處）。
import datetime, os, subprocess, sys, zipfile, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, EXT = os.path.join(ROOT, "raw"), os.path.join(ROOT, "raw_extracted")
N = 8
URL = "https://plvr.land.moi.gov.tw/DownloadSeason?season=%s&type=zip&fileName=lvr_landcsv.zip"
KEEP_SUFFIX = ("_lvr_land_b.csv", "_lvr_land_b_land.csv", "_lvr_land_b_park.csv")
SIX = "abdefh"      # 六都：a臺北 b臺中 d臺南 e高雄 f新北 h桃園（中古屋只取六都）
KEEP_EXACT = ("manifest.csv", "build_time.xml", "schema-main-sale.csv", "schema-park.csv", "schema-land.csv")

def seasons_back(today):
    roc, q = today.year - 1911, (today.month - 1) // 3 + 1
    while True:
        yield "%dS%d" % (roc, q)
        q -= 1
        if q == 0: roc, q = roc - 1, 4

def fetch(season):
    # 政府站台憑證缺 Subject Key Identifier，Python 3.13+ 會拒絕；改用系統 curl（驗證憑證，不關閉檢查）
    out = os.path.join(RAW, season + ".dl")
    subprocess.run(["curl", "-sS", "-f", "-m", "300", "-A", "presale-data-check/1.0", "-o", out, URL % season], check=True)
    data = open(out, "rb").read(); os.remove(out)
    return data

def main():
    os.makedirs(RAW, exist_ok=True); os.makedirs(EXT, exist_ok=True)
    got = []
    for s in seasons_back(datetime.date.today()):
        if len(got) >= N: break
        zp = os.path.join(RAW, s + ".zip")
        # 最新兩季每次重抓（約每 10 天更新）；舊季已有就沿用
        if os.path.exists(zp) and len(got) >= 2:
            got.append(s); continue
        data = fetch(s)
        if len(data) < 5000 or data[:2] != b"PK":   # 尚未開放的季度只回幾百位元組的錯誤頁
            print("跳過（尚無資料）", s); continue
        tmp = zp + ".tmp"
        open(tmp, "wb").write(data); os.replace(tmp, zp)
        print("下載", s, len(data)); got.append(s)
    for s in got:
        d = os.path.join(EXT, s)
        shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
        with zipfile.ZipFile(os.path.join(RAW, s + ".zip")) as z:
            for n in z.namelist():
                if n in KEEP_EXACT or n.endswith(KEEP_SUFFIX) or (len(n) == len("a_lvr_land_a.csv") and n[0] in SIX and n.endswith("_lvr_land_a.csv")):
                    z.extract(n, d)
    print("完成：", ", ".join(sorted(got)))
if __name__ == "__main__": main()
