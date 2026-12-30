"""Stable resale district identifiers, independent of transaction order."""
import hashlib


def district_code(county, district):
    raw = (county + "\0" + district).encode("utf-8")
    return "d_" + hashlib.sha256(raw).hexdigest()[:16]
