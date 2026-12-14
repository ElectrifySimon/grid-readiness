#!/usr/bin/env python3
"""Inline the data and the geometry so the gated page is one self-contained file."""
import datetime, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent
data = json.loads((ROOT / "data" / "dashboard.json").read_text())
geo = json.loads((ROOT / "data" / "countries.geo.json").read_text())
data["rules"] = json.loads((ROOT / "data" / "clauses.json").read_text())


# inline the country flags for the register and the country header
# one flag table keyed by ISO3, looked up by both the React island and the page scripts
flags_all = json.loads((ROOT / "data" / "flags_all.json").read_text())
flags_all.update(json.loads((ROOT / "data" / "flags.json").read_text()))
data["flags"] = flags_all

compact = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
body = ("window.GRIDRULES=" + compact(data) + ";\n"
        "window.__GEO__=" + compact(geo) + ";\n")
(ROOT / "data.js").write_text(body)

html = (ROOT / "index.tpl.html").read_text()
html = html.replace('<script src="data.js"></script>', "<script>\n" + body + "</script>")
for needle in ("__BUILD_DATE__", "ELECTRIFY_DATA"):
    if needle in html:
        raise SystemExit("build failed, leftover: " + needle)
build = ROOT / "build"
build.mkdir(exist_ok=True)

# copy the React bundle for the register component
import shutil
(build / "assets").mkdir(exist_ok=True)
for f in ("ui.js", "ui.css"):
    src = ROOT / "assets" / f
    if src.exists():
        shutil.copy2(src, build / "assets" / f)

(build / "index.html").write_text(html)
print("build/index.html %s bytes, %d countries, %d geometries"
      % (f"{len(html):,}", len(data["countries"]), len(geo["features"])))
