#!/usr/bin/env python3
"""Pull RISE (World Bank data360) and WDI series into data/raw/. Cached: re-runs skip fetches."""
import json, os, time, urllib.request, urllib.parse

RAW = os.path.join(os.path.dirname(__file__), "..", "data", "raw")
os.makedirs(RAW, exist_ok=True)

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) python-urllib"}


def get(url, cache, tries=4):
    path = os.path.join(RAW, cache)
    if os.path.exists(path) and os.path.getsize(path) > 200:
        return json.load(open(path))
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.loads(r.read().decode())
            json.dump(d, open(path, "w"))
            return d
        except Exception as e:
            last = e
            time.sleep(3 * (i + 1))
    raise RuntimeError("fetch failed %s: %s" % (url, last))


def rise(indicators, db="WB_RISE"):
    out = {}
    for ind in indicators:
        rows, skip = [], 0
        while True:
            q = {"DATABASE_ID": db, "INDICATOR": ind, "top": 1000, "skip": skip}
            d = get("https://data360api.worldbank.org/data360/data?" + urllib.parse.urlencode(q),
                    "%s_%s_%d.json" % (db, ind, skip))
            v = d.get("value", [])
            rows += v
            skip += 1000
            if len(rows) >= (d.get("count") or 0) or not v:
                break
            time.sleep(0.6)
        out[ind] = [{"iso": r["REF_AREA"], "y": int(r["TIME_PERIOD"]), "v": float(r["OBS_VALUE"])}
                    for r in rows if r.get("OBS_VALUE") not in (None, "")]
        print("%-26s %6d obs  %3d countries  %s..%s" % (
            ind, len(out[ind]), len({x['iso'] for x in out[ind]}),
            min([x['y'] for x in out[ind]], default=0), max([x['y'] for x in out[ind]], default=0)))
        time.sleep(0.6)
    return out


def wdi(codes, date="2015:2026"):
    out = {}
    for c in codes:
        rows, page = [], 1
        while True:
            u = "https://api.worldbank.org/v2/country/all/indicator/%s?format=json&per_page=2000&page=%d&date=%s" % (c, page, date)
            d = get(u, "wdi_%s_%d.json" % (c, page))
            if not isinstance(d, list) or len(d) < 2 or not d[1]:
                break
            rows += d[1]
            if page >= d[0]["pages"]:
                break
            page += 1
            time.sleep(0.3)
        out[c] = [{"iso": r["countryiso3code"], "y": int(r["date"]), "v": r["value"]}
                  for r in rows if r.get("value") is not None and r.get("countryiso3code")]
        latest = max([x["y"] for x in out[c]], default=0)
        print("%-22s %6d obs  %3d countries  latest %s" % (
            c, len(out[c]), len({x['iso'] for x in out[c]}), latest))
    return out


RISE_IND = [
    "WB_RISE_RE_ALL", "WB_RISE_RE_GOV", "WB_RISE_RE_ELEC", "WB_RISE_RE_TRNS",
    "WB_RISE_RE_LVL_PLYNG_FLD", "WB_RISE_RE_HE_CO",
    "WB_RISE_EE_ALL", "WB_RISE_EE_EES", "WB_RISE_EE_BEC", "WB_RISE_EE_MELS" if False else "WB_RISE_EE_ELS",
    "WB_RISE_EE_MEEP", "WB_RISE_EE_IMUT", "WB_RISE_EE_IMPS", "WB_RISE_EE_IMIC",
    "WB_RISE_EE_FMEE", "WB_RISE_EE_TRN",
    "WB_RISE_EA_ALL", "WB_RISE_ELTN_PL", "WB_RISE_FR_GREL", "WB_RISE_CON_AFEL",
    "WB_RISE_FRM_MGRI", "WB_RISE_FRM_OGS",
    "WB_RISE_CC_ALL", "WB_RISE_CC_CCP", "WB_RISE_CC_SCCP", "WB_RISE_CC_STLA", "WB_RISE_CC_FIAC",
]
WDI_IND = [
    "EG.ELC.ACCS.ZS", "EG.ELC.ACCS.UR.ZS", "EG.ELC.ACCS.RU.ZS", "EG.CFT.ACCS.ZS",
    "EG.ELC.LOSS.ZS", "EG.USE.ELEC.KH.PC", "EG.ELC.RNEW.ZS", "EG.FEC.RNEW.ZS",
    "SP.POP.TOTL", "EN.POP.DNST", "SP.URB.TOTL.IN.ZS",
    "NY.GDP.PCAP.CD", "NE.GDI.TOTL.ZS", "BX.KLT.DINV.WD.GD.ZS",
    "GE.EST", "RQ.EST", "CC.EST", "EG.IMP.CONS.ZS",
]

if __name__ == "__main__":
    r = rise(RISE_IND)
    w = wdi(WDI_IND)
    g = rise(["GOV_WGI_RQ", "GOV_WGI_GE", "GOV_WGI_CC"], db="WB_WGI")
    json.dump({"rise": r, "wdi": w, "wgi": g}, open(os.path.join(RAW, "all.json"), "w"))
    print("\ncountries in RE_ALL:", len({x['iso'] for x in r['WB_RISE_RE_ALL']}))
