# 捷運站（內政部「捷運車站」開放資料，803 點）→ 所在縣市區。缺地址的站用國土測繪中心公開的「座標回傳行政區」API（data.gov.tw 101898）補。
import json, re, os, subprocess, time, xml.etree.ElementTree as ET
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, "data", "mrt_stations.json"); S = json.load(open(src, encoding="utf-8"))
for r in S:
    m = re.match(r"(.{2,3}[市縣])(.{1,3}?[區鄉鎮市])", r["ADDRESS"].replace("台", "臺"))
    if m: r["縣市"], r["區"] = m.group(1), m.group(2)
for r in S:
    if "區" in r: continue
    u = "https://api.nlsc.gov.tw/other/TownVillagePointQuery/%s/%s/4326" % (r["lon"], r["lat"])
    t = subprocess.run(["curl", "-sS", "-m", "30", u], capture_output=True).stdout.decode("utf-8", "replace")
    try:
        e = ET.fromstring(t.encode("utf-8")); r["縣市"], r["區"] = e.findtext("ctyName"), e.findtext("townName")
    except Exception: r["縣市"] = r["區"] = None
    time.sleep(1.0)
json.dump(S, open(src, "w", encoding="utf-8"), ensure_ascii=False)
print(sum(1 for r in S if r.get("區")), "/", len(S))
