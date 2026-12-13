#!/usr/bin/env python3
"""Build data/dashboard.json for the Grid Readiness page from data/raw/all.json."""
import json, os, urllib.request, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "data", "dashboard.json")

PILLARS = {
    "WB_RISE_RE_ALL": "Renewable energy",
    "WB_RISE_EE_ALL": "Energy efficiency",
    "WB_RISE_EA_ALL": "Energy access",
    "WB_RISE_CC_ALL": "Clean cooking",
}
WDI = {
    "EG.ELC.ACCS.ZS": "access_pct",
    "EG.ELC.LOSS.ZS": "losses_pct",
    "EG.USE.ELEC.KH.PC": "kwh_pc",
    "SP.POP.TOTL": "pop",
    "NY.GDP.PCAP.CD": "gdppc",
}


def meta():
    p = os.path.join(RAW, "wb_countries.json")
    if os.path.exists(p):
        return json.load(open(p))
    d = json.loads(urllib.request.urlopen(
        "https://api.worldbank.org/v2/country?format=json&per_page=400", timeout=60).read().decode())
    rows = [{"iso": r["id"], "name": r["name"], "region": (r.get("region") or {}).get("value"),
             "income": (r.get("incomeLevel") or {}).get("value")}
            for r in d[1] if r.get("region") and r["region"]["value"] != "Aggregates"]
    json.dump(rows, open(p, "w"))
    return rows


def latest(series):
    by = collections.defaultdict(dict)
    for r in series:
        by[r["iso"]][r["y"]] = r["v"]
    return {iso: (max(v), v[max(v)]) for iso, v in by.items() if v}


def yearly(series):
    by = collections.defaultdict(dict)
    for r in series:
        by[r["iso"]][r["y"]] = round(r["v"], 2)
    return by


def main():
    allraw = json.load(open(os.path.join(RAW, "all.json")))
    countries_meta = meta()
    rise, wdi = allraw["rise"], allraw["wdi"]

    rise_latest = {k: latest(v) for k, v in rise.items() if k in PILLARS}
    wdi_latest = {k: latest(v) for k, v in wdi.items() if k in WDI}

    rows = []
    for m in countries_meta:
        iso = m["iso"]
        rec = {"iso": iso, "name": m["name"], "region": m["region"], "income": m["income"]}
        got = False
        for code, label in PILLARS.items():
            v = rise_latest.get(code, {}).get(iso)
            k = code.replace("WB_RISE_", "").lower()          # re_all, ee_all, ea_all, cc_all
            rec["rise_" + k] = v[1] if v else None
            rec["rise_" + k + "_yr"] = v[0] if v else None
            if v:
                got = True
        for code, key in WDI.items():
            v = wdi_latest.get(code, {}).get(iso)
            rec[key] = round(v[1], 2) if v and key != "pop" else (int(v[1]) if v else None)
            rec[key + "_yr"] = v[0] if v else None
            if v:
                got = True
        if got:
            rows.append(rec)

    # keep countries with a RISE renewable score, plus any with grid data
    keep = [r for r in rows if r.get("rise_re_all") is not None or r.get("losses_pct") is not None]
    keep.sort(key=lambda r: (r.get("rise_re_all") is None, -(r.get("rise_re_all") or 0)))

    years = sorted({y for s in rise["WB_RISE_RE_ALL"] for y in []})
    series = {}
    for code, label in PILLARS.items():
        series[code] = yearly(rise[code])

    out = {
        "meta": {
            "rise_year": max([r["rise_re_all_yr"] for r in keep if r.get("rise_re_all_yr")] or [0]),
            "n_countries": len(keep),
            "n_rise": len([r for r in keep if r.get("rise_re_all") is not None]),
            "n_losses": len([r for r in keep if r.get("losses_pct") is not None]),
            "losses_year": max([r["losses_pct_yr"] for r in keep if r.get("losses_pct_yr")] or [0]),
        },
        "pillars": PILLARS,
        "wdi": WDI,
        "countries": keep,
        "series": series,
    }
    json.dump(out, open(OUT, "w"), separators=(",", ":"))
    print("countries:", len(keep), "with RISE:", out["meta"]["n_rise"],
          "with losses:", out["meta"]["n_losses"], "RISE year:", out["meta"]["rise_year"])
    byreg = collections.Counter(r["region"] for r in keep)
    print(dict(byreg))


if __name__ == "__main__":
    main()
