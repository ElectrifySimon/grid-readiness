#!/usr/bin/env python3
"""Build data/dashboard.json: RISE (27 instruments), WDI (18 series), WGI (3 governance)."""
import json, os, urllib.request, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT = os.path.join(ROOT, "data", "raw"), os.path.join(ROOT, "data", "dashboard.json")

WDI = {
    "EG.ELC.ACCS.ZS": "access", "EG.ELC.ACCS.UR.ZS": "access_urban",
    "EG.ELC.ACCS.RU.ZS": "access_rural", "EG.CFT.ACCS.ZS": "clean_fuels",
    "EG.ELC.LOSS.ZS": "losses", "EG.USE.ELEC.KH.PC": "kwh_pc",
    "EG.ELC.RNEW.ZS": "re_elec", "EG.FEC.RNEW.ZS": "re_fec",
    "SP.POP.TOTL": "pop", "EN.POP.DNST": "density", "SP.URB.TOTL.IN.ZS": "urban",
    "NY.GDP.PCAP.CD": "gdppc", "NE.GDI.TOTL.ZS": "investment",
    "BX.KLT.DINV.WD.GD.ZS": "fdi", "EG.IMP.CONS.ZS": "energy_imports",
}
WGI = {"GOV_WGI_RQ": "rq", "GOV_WGI_GE": "ge", "GOV_WGI_CC": "cc"}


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


def series_map(rows):
    by = collections.defaultdict(dict)
    for r in rows:
        by[r["iso"]][r["y"]] = r["v"]
    return by


def latest(by, iso, max_year=None):
    d = by.get(iso) or {}
    ys = [y for y in d if max_year is None or y <= max_year]
    if not ys:
        return None, None
    y = max(ys)
    return round(d[y], 3), y


def main():
    raw = json.load(open(os.path.join(RAW, "all.json")))
    labels = json.load(open(os.path.join(RAW, "rise_labels.json")))
    cm = meta()

    rise_series = {k: series_map(v) for k, v in raw["rise"].items()}
    wdi_series = {k: series_map(v) for k, v in raw["wdi"].items() if k in WDI}
    wgi_series = {k: series_map(v) for k, v in raw["wgi"].items() if k in WGI}

    instruments = []
    for code, label in labels.items():
        n = len({r["iso"] for r in raw["rise"].get(code, [])})
        instruments.append({"code": code, "name": label, "countries": n})

    rows = []
    for m in cm:
        iso = m["iso"]
        rec = {"iso": iso, "name": m["name"], "region": (m["region"] or "").strip(), "income": m["income"]}
        got = False
        rise = {}
        for code in labels:
            v, y = latest(rise_series.get(code, {}), iso)
            if v is not None:
                rise[code] = v
                got = True
        rec["rise"] = rise
        w = {}
        for code, key in WDI.items():
            v, y = latest(wdi_series.get(code, {}), iso)
            if v is not None:
                w[key] = v if key == "pop" else round(v, 2)
                w[key + "_y"] = y
                got = True
        rec["w"] = w
        g = {}
        for code, key in WGI.items():
            v, y = latest(wgi_series.get(code, {}), iso)
            if v is not None:
                g[key] = round(v, 3)
                g[key + "_y"] = y
        rec["g"] = g
        if got:
            rows.append(rec)

    rows.sort(key=lambda r: (-(r["rise"].get("WB_RISE_RE_ALL") or -1), r["name"]))

    # regional medians per instrument
    def med(vals):
        v = sorted([x for x in vals if x is not None])
        if not v:
            return None
        n = len(v)
        return round(v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2, 1)

    regions = sorted({r["region"] for r in rows if r["region"]})
    agg = {}
    for code in labels:
        agg[code] = {rg: med([r["rise"].get(code) for r in rows if r["region"] == rg]) for rg in regions}
        agg[code]["World"] = med([r["rise"].get(code) for r in rows])

    # per-country trend for the headline score
    trends = {}
    for iso, d in rise_series.get("WB_RISE_RE_ALL", {}).items():
        if d:
            trends[iso] = {str(k): round(v, 1) for k, v in sorted(d.items())}

    out = {
        "meta": {
            "n": len(rows),
            "n_rise": len([r for r in rows if r["rise"].get("WB_RISE_RE_ALL") is not None]),
            "n_losses": len([r for r in rows if r["w"].get("losses") is not None]),
            "rise_year": 2023,
            "instruments": len(instruments),
            "regions": regions,
        },
        "labels": labels,
        "instruments": instruments,
        "wdi_keys": WDI,
        "agg": agg,
        "countries": rows,
        "trends": trends,
    }
    json.dump(out, open(OUT, "w"), separators=(",", ":"))
    print("countries", len(rows), "| rise", out["meta"]["n_rise"],
          "| losses", out["meta"]["n_losses"], "| instruments", len(instruments),
          "| json", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
