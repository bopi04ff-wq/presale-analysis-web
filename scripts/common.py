# 共用判斷邏輯（特殊交易旗標、樓層解析）。03_validate.py 內有同樣邏輯的原始版本；兩邊若要改，請一起改。
import re
PING = 3.305785
CN = {"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9}
def f(x):
    try: return float(x)
    except: return None
def cn2int(s):
    if not s: return None
    if "百" in s:
        a, b = s.split("百", 1); return CN.get(a, 1) * 100 + (cn2int(b) or 0)
    if "十" in s:
        a, b = s.split("十", 1); return CN.get(a, 1) * 10 + CN.get(b, 0)
    return CN.get(s)
def floor_of(s):
    m = re.fullmatch(r"(地下)?([一二三四五六七八九十百]+)層", s or "")
    return cn2int(m.group(2)) if m and not m.group(1) else None
# 旗標位元：低 9 位是「要從行情中剔除」的特殊交易，512 以上只是提示
FLAG = {"親友":1, "店面":2, "一樓":4, "車位單賣":8, "解約":16, "安置住宅":32, "含裝潢家具":64, "建商地主":128, "單價缺漏":256, "透天整棟":512}
EXCLUDE_MASK = 0x1FF
def is_first_floor(value):
    # 1F、1+2 等仍代表一樓；10、11、12 不可因開頭為 1 而誤判。
    return bool(re.match(r"^(一二|一\.二|一層|一樓|1(?!\d))", value or ""))
def flags(r):
    b, bn, ft = r["備註"], r["棟及號"], r["建物型態"]; v = 0
    if "親友、員工、共有人或其他特殊關係間之交易" in b: v |= 1
    if ft.startswith("店面") or "店" in bn or re.search("店面|店鋪", b): v |= 2
    if is_first_floor(r["移轉層次"]): v |= 4
    if r["交易標的"] == "車位": v |= 8
    if r["解約情形"] != "" or re.search("解約|解除|撤銷", b): v |= 16
    if "安置住宅" in b: v |= 32
    if "非屬預售屋價格之費用" in b: v |= 64
    if "建商與地主" in b: v |= 128
    u = f(r["單價元平方公尺"])
    if not (u and u > 0): v |= 256
    if r["移轉層次"] in ("全", "全部"): v |= 512
    return v
def split_unit(bn, floor=None):
    """棟及號 → (棟, 戶)；戶去掉樓層字樣，銷售表用。"""
    m = re.match(r"^(.+?)棟(.*)$", bn)
    dong, rest = (m.group(1).strip(), m.group(2)) if m else ("", bn)
    rest = re.sub(r"號$", "", rest.strip())
    rest = re.sub(r"\d{1,3}\s*[Ff]|\d{1,3}樓|[一二三四五六七八九十]+樓", "", rest)
    rest = rest.strip("-－ _/")
    if floor:                                   # 「A02-04」這類把樓層寫成純數字的，拿掉與樓層相同的那一段
        rest = "-".join(t for t in rest.split("-") if not (t.isdigit() and int(t) == floor)) or rest
    return dong, (rest or "-")
