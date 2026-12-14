# Grid Readiness: build and operations runbook

Last updated 2026-12-14. Verified against the tree at that date. Rebuild it if the tree moves.

Live: https://electrifysimon.github.io/grid-readiness/
Repo: `/home/simon/projects/gridrules`, branch `main`, served by GitHub Pages from this tree.

## 1. What ships

One static HTML file, currently 615 KB, plus two bundles and a font set. No server, no runtime framework beyond the bundles.

| Piece | Source | Output |
|---|---|---|
| Page shell, styles, page scripts | `index.tpl.html` | inlined into `build/index.html` |
| Register island (React) | `ui/src/main.jsx`, `ui/src/index.css` | `assets/ui.js` (450 KB), `assets/ui.css` (119 KB) |
| Chart library | `vendor/` | inlined |
| Data | `data/dashboard.json`, `data/clauses.json`, `data/flags.json`, `data/flags_all.json`, `data/iso2.json` | inlined as `window.GRIDRULES` |
| Fonts | `vendor/fonts/` | copied into `build/` |

## 2. Rebuild

```bash
cd /home/simon/projects/gridrules
cd ui && npx vite build && cd ..     # only when ui/src changed
python3 build.py                     # always
python3 -m http.server 8099 -d .     # then http://127.0.0.1:8099/build/index.html
```

Vite writes to `../assets/ui.js`; `build.py` copies `assets/` into `build/assets/` and inlines the rest. Order matters.

Publishing is a commit and a push; Pages rebuilds from `main`:

```bash
cp build/assets/ui.js build/assets/ui.css assets/
cp build/index.html index.html
git add -A && git commit -m "..." && git push origin main
sleep 55
curl -s https://electrifysimon.github.io/grid-readiness/ -o /tmp/live.html -w "%{http_code} %{size_download}\n"
curl -s https://electrifysimon.github.io/grid-readiness/assets/ui.js | grep -c "<a string you just changed>"
```

Bundle strings only appear in `ui.js`, never in the HTML, so grep the bundle when checking island changes.

`publish.sh` is a separate, optional step: it builds, then runs staticrypt over `build/index.html` into `gated/` with a password set inside the script, and copies `vendor/` and `data/countries.geo.json` alongside. It produces a gated download and does not deploy anything. The public site is not gated.

## 3. Data contract

`data/dashboard.json` is an object, not a flat list:

- `meta`: `{n: 217, n_rise: 140, n_losses: 149, rise_year: 2023, instruments: 27, regions: [...]}`
- `labels`: 27 RISE indicator codes to display names
- `instruments`: 27 records, `{code, name, countries}`
- `agg`: 27 aggregates keyed by indicator code
- `countries`: 217 records, `{iso, name, region, income, rise{}, w{}, g{}}`. `rise` is keyed by RISE code. `w` holds WDI values, each paired with a `_y` year: `access`, `access_urban`, `access_rural`, `clean_fuels`, `losses`, `kwh_pc`, `pop`, `urban`, `density`, `re_elec`, `re_fec`, `investment`, `fdi`, `gdppc`, `energy_imports`. `g` holds `rq`, `ge`, `cc` with `_y` years
- `trends`: 140 country series keyed by ISO3

`data/clauses.json`: 35 instruments, one per country: `{iso, country, instrument, short, kind, year, date, status, changes, model, source, url, flags{study, clock, fee, cap, dormant}}`. The island reads `iso, country, instrument, short, kind, year, flags`.

Missing values are `null`, never zero.

**Counts are derived, never typed.** `buildClaims()` computes each claim band from the payload at load; the register chips count `window.GRIDRULES.rules` at render. A number in the markup or in a JS string is a bug.

Flags: `flags_all.json` holds 216 base64 PNGs keyed by ISO3, `flags.json` overrides the 35 register countries. `CHI` has no ISO2 match and renders without a flag.

## 4. Layout rules

- **One card per tab.** The tab supplies heading and claim; the panel holds data only. No definition blocks, no "how to read this", no counts in prose.
- **Three kinds of static text are allowed inside a tab:** card title, unit line (`measure · unit · years`), source line. Nothing else. The "swipe the table sideways" hint was removed; a sticky header is the affordance.
- **Claims are computed.** `TAB_CLAIM = buildClaims()` reads the payload.
- **Register is a table, not a stack of cards.** `table-fixed` plus `colgroup`, two-line records (instrument name, then kind in muted type), dots only where a mechanism is present, no placeholder dashes.

## 5. CSS traps on this page

Each of these cost real time. Do not reintroduce them.

1. **Tailwind preflight is deliberately absent.** `ui/src/index.css` is the library's globals with `@import "tailwindcss"` and `@source` stripped, because preflight resets the hand-written page styles. Consequence: browser defaults survive. React `<button>` rows came out with a beige UA background until `#ui-root button` was reset.
2. **ID selectors beat utilities.** A reset written `#ui-root button{padding:0;background:none;border:0}` outranks `px-4 py-3 bg-...` and silently strips a component's padding and fill. The register rows collapsed to 39px and the filter chips lost their borders and fills this way. Keep the reset to typography and cursor.
3. **`.charts{display:grid}` beats `[hidden]`.** Hidden panels kept laying out and added 48px of dead space above the register until `[hidden]{display:none!important}` was added.
4. **Negative margins on a scroll container widen the document.** A chips row using `-mx-4 px-4 overflow-x-auto` pushed the page to 406px on a 390px screen, so every mobile screen scrolled sideways. Assert `document.documentElement.scrollWidth === clientWidth`.

Also load-bearing: the tab panels sit outside `#app`, which carries 48px bottom padding. On mobile that padding lands between the claim and the first card, hence `#app{padding-bottom:6px}` and `#clauses,#country,#grid,#govern,#rise,#tblwrap{padding:0 12px}`.

## 6. Register island

Ethereal UI (`@etherealui/react`) supplies only `Dialog` and `DialogContent`. `EnterpriseDataTable` is bound to a SaaS customer schema (`name, email, status, amount`) and cannot take country and mechanism columns, so the table is native elements on the library's tokens.

Token map in `ui/src/index.css`: `--background: var(--bg)`, `--foreground: var(--ink)`, `--card: var(--surface)`, `--primary: var(--accent)`, `--border: var(--line)`.

`process is not defined` at load comes from the library's UMD build. `ui/vite.config.js` sets `define: {"process.env.NODE_ENV": "\"production\"", "process.env": "{}"}`. Without it the bundle is 780 KB and throws.

## 7. Mobile

The table is hidden below 768px; `MobileRow` renders instead.

Row anatomy: flag and country with the year right-aligned, instrument indented under the country name, mechanism tags in their own 17px line. The tag line is always present even when empty, which is what holds all 35 rows at exactly 81px.

Pre-ship checks, run in the page:

```js
// one distinct height across all rows
[...new Set([...document.querySelectorAll('#ui-root .md\\:hidden button')]
  .map(b => Math.round(b.getBoundingClientRect().height)))]   // expect [81]

// no horizontal overflow
document.documentElement.scrollWidth === document.documentElement.clientWidth  // true
```

## 8. Verification

- **Numbers:** recompute from `data/*.json` in Python and compare with what the page claims. Never read a claim off the screen.
- **Text:** strip scripts, styles and SVG from `build/index.html`, then read. Long headings register as short paragraphs on a built page; that is a known artefact.
- **Charts:** axis label widths and tick counts were tuned by hand in the chart guard inside `index.tpl.html` (category labels 168px, scatter 9.5px at 58px width, line height 11). Re-measure below 520px.
- **Register accessibility:** rows are `tabIndex=0`, Enter and Space open the dialog, filter chips carry `aria-pressed`.

## 9. Machine notes

Headless Chromium on this box crashes on roughly two launches in three: wrap probes in a retry loop of six to eight attempts. Vision calls time out on tall screenshots, so crop to under 1320x600 before asking a model to read one.

## 10. Open items

- The 217 rows include World Bank aggregates (AFE, AFW); they are not filtered from the counts.
- Mexico (Codigo de Red 2.0) and Saudi Arabia (WERA) are unfetchable and excluded rather than paraphrased.
- Morocco (`sgg.gov.ma` returns 0 bytes) and Croatia (`hops.hr` returns a 245-byte stub) rest partly on secondary legal summaries.
- Croatia has no reliable year and shows `n.d.`.
- Only the register is React; the other five tabs are still hand-written chart markup.
- `build/_uitest.html` is a leftover test page and should not be published.
