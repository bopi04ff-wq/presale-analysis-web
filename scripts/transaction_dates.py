"""Sale-date publication gate. Never repair or overwrite government values.

Require the unambiguous YYYMMDD ROC form, a real calendar day, and no future
date. The eight-quarter window describes release batches, not sale dates:
well-formed older transactions remain eligible (including delayed reports).
"""
import datetime
import re


def transaction_date(value, as_of=None):
    if not isinstance(value, str) or not re.fullmatch(r'[0-9]{7}', value):
        return None, 'ambiguous_format'
    try:
        day = datetime.date(int(value[:3]) + 1911, int(value[3:5]), int(value[5:]))
    except ValueError:
        return None, 'invalid_calendar'
    if day > (as_of or datetime.date.today()):
        return None, 'future_date'
    return day, None


def valid_sale_rows(rows, as_of=None):
    as_of = as_of or datetime.date.today()
    valid, reasons = [], {}
    for row in rows:
        _, reason = transaction_date(row['交易年月日'], as_of)
        if reason:
            reasons[reason] = reasons.get(reason, 0) + 1
        else:
            valid.append(row)
    return valid, {'rule': 'roc-sale-date-v1', 'as_of': as_of.isoformat(),
                   'scope': 'raw_sale_table', 'excluded': sum(reasons.values()), 'reasons': reasons}
