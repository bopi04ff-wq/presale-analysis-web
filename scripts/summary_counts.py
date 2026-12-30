"""Count the actual observations behind an aggregate price."""


def unit_summary(rows, price_index, flag_index, mask, positive_only=False):
    result = {"total": 0, "included": 0, "excluded": 0, "missing": 0, "reasons": {}}
    for row in rows:
        result["total"] += 1
        price = row[price_index]
        missing = price is None or (positive_only and price <= 0)
        if missing:
            result["missing"] += 1
        flagged = row[flag_index] & mask
        if flagged:
            result["excluded"] += 1
            bit = 1
            while bit <= mask:
                if flagged & bit:
                    key = str(bit)
                    result["reasons"][key] = result["reasons"].get(key, 0) + 1
                bit <<= 1
        elif not missing:
            result["included"] += 1
    return result
