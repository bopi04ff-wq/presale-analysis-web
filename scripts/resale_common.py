# 中古屋（成屋買賣）共用：日期、地址正規化、特殊交易旗標、戶鍵
import re, datetime
from transaction_dates import valid_sale_rows, transaction_date
TR = str.maketrans("０１２３４５６７８９－　", "0123456789- ")
PING = 3.305785
RESID = {"住宅大樓(11層含以上有電梯)", "華廈(10層含以下有電梯)", "公寓(5樓含以下無電梯)", "透天厝", "套房(1房1廳1衛)"}
FL = {"親友": 1, "預售屋分件": 2, "協議價購": 4, "政府標讓售": 8, "地清繼承標售": 16, "僅車位": 32, "公共設施保留地": 64, "畸零地都更": 128, "農作物農舍": 256, "含租約": 512,
      "地上權": 1024, "債權債務急買": 2048, "增建未登記": 4096, "含裝潢家具": 8192, "毛胚": 16384, "單價缺漏": 32768}
FL['持分交易'] = 65536
FL['車位拆分未明'] = 131072
EXCL = 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 | 32768 | 65536 | 131072
def pdate(d):
    d = (d or "").strip()
    try:
        if len(d) == 7: return datetime.date(int(d[:3]) + 1911, int(d[3:5]), int(d[5:7]))
        if len(d) == 6: return datetime.date(int(d[:2]) + 1911, int(d[2:4]), int(d[4:6]))
    except ValueError: return None
    return None
def f(x):
    try: return float(x)
    except: return None

def comparable_unit(r):
    gross, total = f(r.get('建物移轉總面積平方公尺')), f(r.get('總價元'))
    pa, pp = f(r.get('車位移轉總面積平方公尺')) or 0, f(r.get('車位總價元')) or 0
    has_parking = '車位' in r.get('交易標的', '') or bool(r.get('車位類別')) or pa > 0 or pp > 0
    if not gross or not total or gross <= 0 or total <= 0:
        return None
    if has_parking and not (0 < pa < gross and 0 < pp < total):
        return None
    return round((total - pp) / ((gross - pa) / PING) / 10000, 1)
def bkey(addr):
    a = re.sub(r"\s+", "", (addr or "").translate(TR))
    m = re.match(r"^(.*?\d+(?:之\d+)?號)", a)
    return (m.group(1), a[m.end():]) if m else (None, a)
def flags(r):
    b = r["備註"]; v = 0
    if re.search("親友、員工、共有人或其他特殊關係|直系親屬|直系血親|二親等|三親等|配偶|贈與|權利讓渡|親屬", b): v |= 1
    if "預售屋" in b and "分件登記" in b or "分件登記" in b: v |= 2
    if "協議價購" in b: v |= 4
    if "政府機關標讓售" in b or "標讓售" in b: v |= 8
    if "地清" in b or "未辦繼承" in b or "標售" in b: v |= 16
    if "僅車位交易" in b or r["交易標的"] == "車位": v |= 32
    if "公共設施保留地" in b: v |= 64
    if "畸零地" in b or "重建或重劃" in b or "都更" in b: v |= 128
    if "農作物" in b or "農舍" in b: v |= 256
    if "含租約" in b: v |= 512
    if "地上權" in b: v |= 1024
    if "債權債務" in b or "急買急賣" in b: v |= 2048
    if re.search("增建|未登記|頂樓加蓋|陽台外推|陽臺外推|夾層", b): v |= 4096
    if re.search("傢俱|家具|裝潢|家電", b): v |= 8192
    if "毛胚" in b: v |= 16384
    if re.search('持分買賣|持分交易|部分持分|部分權利|應有部分|非全部持分', b): v |= 65536
    if ('車位' in r['交易標的'] or r.get('車位類別')) and comparable_unit(r) is None: v |= 131072
    u = f(r["單價元平方公尺"])
    if not (u and u > 0): v |= 32768
    return v
def load_resale(con, date_quality=None):
    out = []
    rows, quality = valid_sale_rows(dict(r) for r in con.execute("select rowid rid,* from resale"))
    if date_quality is not None: date_quality.update(quality)
    for r in rows:
        if r["建物型態"] not in RESID | {'其他', '辦公商業大樓', '工廠', '廠辦', '店面(店舖)', '店面(店鋪)'} or not r["交易標的"].startswith("房地"): continue
        d, _ = transaction_date(r["交易年月日"]); bk, rest = bkey(r["土地位置建物門牌"])
        if not d or not bk: continue
        tp, pp = f(r["總價元"]) or 0, f(r["車位總價元"]) or 0
        net = round(((f(r["建物移轉總面積平方公尺"]) or 0) - (f(r["車位移轉總面積平方公尺"]) or 0)) / PING, 1)
        r.update(_d=d, _ord=d.toordinal(), _bkey=bk, _addr=r["土地位置建物門牌"].translate(TR), _net=net, _price=(tp - pp) if tp - pp > 0 else None, _fl=flags(r),
                 _lay="%s/%s/%s" % (r["建物現況格局-房"], r["建物現況格局-廳"], r["建物現況格局-衛"]))
        r["_rest"] = rest
        r["_unit_specific"] = (r["移轉層次"] in ("全", "全部")) or ("之" in rest)
        r["_ukey"] = (r["county"], bk, r["移轉層次"], net, r["_lay"])
        out.append(r)
    return out
