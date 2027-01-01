"""Coverage guard for a rolling window of listable residential transactions."""
COUNTY_CODES = frozenset('abcdefghijkmnopqtuvwxz')
# 金門、澎湖、連江交易少，整個資料期間可能沒有可列住宅成交。
# 本島 19 縣市仍逐一必備，不能用總縣市數掩蓋主要市場缺漏。
OPTIONAL_COUNTIES = {'w': '金門縣', 'x': '澎湖縣', 'z': '連江縣'}
REQUIRED_COUNTIES = COUNTY_CODES - OPTIONAL_COUNTIES.keys()


def coverage_errors(counties):
    codes = [c['c'] for c in counties]
    present = set(codes)
    errors = []
    if missing := REQUIRED_COUNTIES - present:
        errors.append('缺少必要縣市：' + ', '.join(sorted(missing)))
    if unknown := present - COUNTY_CODES:
        errors.append('未知縣市代碼：' + ', '.join(sorted(unknown)))
    if len(codes) != len(present):
        errors.append('縣市代碼重複')
    for county in counties:
        if not county['d'] or not any(d['b'] > 0 for d in county['d']):
            errors.append(county['n'] + ' 列入索引卻沒有門牌資料')
    return errors
