const DATA = window.GRIDRULES || {countries: [], labels: {}, agg: {}, trends: {}, meta: {}};
const ROWS = DATA.countries || [];
const META = DATA.meta || {};
const LAB = DATA.labels || {};
const AGG = DATA.agg || {};
const TR = DATA.trends || {};
const byIso = Object.fromEntries(ROWS.map(r => [r.iso, r]));
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const $ = s => document.querySelector(s);

const fmtInt = n => n == null ? "-" : new Intl.NumberFormat("en-GB", {maximumFractionDigits: 0}).format(n);
const fmt1 = n => n == null ? "-" : (Math.round(n * 10) / 10).toFixed(1);
const fmt2 = n => n == null ? "-" : (Math.round(n * 100) / 100).toFixed(2);
const fmtMil = n => { if (n == null) return "-"; const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1) + "bn";
  if (a >= 1e6) return (n / 1e6).toFixed(0) + "m";
  return fmtInt(n); };
const med = a => { const v = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y);
  if (!v.length) return null; const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const sc = (r, code) => r && r.rise ? (r.rise[code] == null ? null : r.rise[code]) : null;
const RE_ALL = "WB_RISE_RE_ALL";

const ACCENT = () => cssVar("--accent");
const INK = () => cssVar("--ink");
const MUTED = () => cssVar("--muted");
const LINE = () => cssVar("--line");
const DARK = () => document.documentElement.dataset.theme === "dark";
const FONT = () => getComputedStyle(document.body).fontFamily.split(",")[0].replace(/["']/g, "").trim();

const rampHue = t => (DARK()
  ? ["#18304d", "#1f4b74", "#2a6a9c", "#3a8cc4", "#63b0e6", "#9ad3f7"]
  : ["#dfe8f4", "#b9d0e9", "#8db4dd", "#5f92cb", "#3a6eb5", "#24508f"])[Math.max(0, Math.min(5, t))];
const bandTone = v => v == null ? null : v >= 80 ? 5 : v >= 60 ? 4 : v >= 40 ? 3 : v >= 20 ? 2 : 1;
const PARTS = [
  {name: "Renewable energy", all: "WB_RISE_RE_ALL"},
  {name: "Energy efficiency", all: "WB_RISE_EE_ALL"},
  {name: "Electricity access", all: "WB_RISE_EA_ALL"},
  {name: "Clean cooking", all: "WB_RISE_CC_ALL"},
];
const SHORT = {
  "WB_RISE_RE_GOV": "Renewable energy governance",
  "WB_RISE_RE_ELEC": "Renewables in the electricity sector",
  "WB_RISE_RE_TRNS": "Renewables in transport",
  "WB_RISE_RE_LVL_PLYNG_FLD": "Level playing field for renewables",
  "WB_RISE_RE_HE_CO": "Renewable heating and cooling",
  "WB_RISE_EE_EES": "Energy efficiency governance",
  "WB_RISE_EE_BEC": "Building energy codes",
  "WB_RISE_EE_ELS": "Energy labelling systems",
  "WB_RISE_EE_MEEP": "Minimum performance standards",
  "WB_RISE_EE_IMUT": "Utility efficiency programmes",
  "WB_RISE_EE_IMPS": "Public sector efficiency",
  "WB_RISE_EE_IMIC": "Industrial and commercial users",
  "WB_RISE_EE_FMEE": "Financing mechanisms",
  "WB_RISE_EE_TRN": "Efficiency in transport",
  "WB_RISE_ELTN_PL": "Electrification planning",
  "WB_RISE_FR_GREL": "Grid electrification framework",
  "WB_RISE_CON_AFEL": "Consumer affordability",
  "WB_RISE_FRM_MGRI": "Minigrid framework",
  "WB_RISE_FRM_OGS": "Off-grid systems framework",
  "WB_RISE_CC_CCP": "Clean cooking planning",
  "WB_RISE_CC_SCCP": "Scope of cooking planning",
  "WB_RISE_CC_STLA": "Cooking standards and labelling",
  "WB_RISE_CC_FIAC": "Cooking incentives",
  "WB_RISE_RE_ALL": "Renewable energy score",
  "WB_RISE_EE_ALL": "Energy efficiency score",
  "WB_RISE_EA_ALL": "Electricity access score",
  "WB_RISE_CC_ALL": "Clean cooking score",
};
const nameOf = c => SHORT[c] || LAB[c] || c;

function buildKpis() {
  const withRise = ROWS.filter(r => sc(r, RE_ALL) != null);
  const losses = ROWS.map(r => r.w && r.w.losses).filter(x => x != null);
  const weak = withRise.filter(r => sc(r, RE_ALL) < 40);
  const weakPop = weak.reduce((s, r) => s + ((r.w && r.w.pop) || 0), 0);
  const cards = [
    ["Countries", fmtInt(ROWS.length), `${withRise.length} with a regulatory score`],
    ["Regulatory instruments", fmtInt(META.instruments), "scored 0 to 100 in each country"],
    ["Median renewable score", fmt1(med(withRise.map(r => sc(r, RE_ALL)))), `out of 100, ${META.rise_year}`],
    ["Median grid losses", fmt1(med(losses)) + "%", "of electricity output"],
    ["In weak frameworks", fmtMil(weakPop), `people, in the ${weak.length} countries below 40`],
  ];
  $("#kpis").innerHTML = cards.map(([l, n, s]) =>
    `<div class="kpi"><div class="l">${l}</div><div class="n">${n}</div><div class="sub2">${s}</div></div>`).join("");
}

let FILTER = "all";
const MAPID = "c-map";
const MW = 1000, MH = 500, LAT_TOP = 84, LAT_BOT = -58;
const px = lon => (lon + 180) / 360 * MW;
const py = lat => (LAT_TOP - Math.max(LAT_BOT, Math.min(LAT_TOP, lat))) / (LAT_TOP - LAT_BOT) * MH;
const ringPath = ring => ring.map((c, i) => (i ? "L" : "M") + px(c[0]).toFixed(1) + " " + py(c[1]).toFixed(1)).join(" ") + "Z";
function geoPath(g) {
  if (!g) return "";
  if (g.type === "Polygon") return g.coordinates.map(ringPath).join(" ");
  if (g.type === "MultiPolygon") return g.coordinates.map(p => p.map(ringPath).join(" ")).join(" ");
  return "";
}
function drawMap() {
  const host = document.getElementById(MAPID);
  if (!host) return;
  const parts = [];
  for (const f of window.__GEO__.features) {
    const iso = (f.properties.iso || "").toUpperCase();
    const r = byIso[iso];
    const v = sc(r, RE_ALL);
    const tone = bandTone(v);
    const fill = tone ? rampHue(tone) : "url(#landFill)";
    const dim = FILTER === "all" ? false
      : FILTER === "scored" ? v == null
      : FILTER === "high" ? !(v != null && v >= 60)
      : !(v == null || v >= 60);
    parts.push(`<path class="cty${dim ? " dim" : ""}${tone ? " lit" : ""}" data-iso="${iso}"
      d="${geoPath(f.geometry)}" fill="${fill}" stroke="${DARK() ? "#0a1220" : "#ffffff"}"
      stroke-width=".55" stroke-linejoin="round"></path>`);
  }
  const grat = [];
  for (let lon = -180; lon <= 180; lon += 30) grat.push(`<line x1="${px(lon).toFixed(1)}" y1="0" x2="${px(lon).toFixed(1)}" y2="${MH}"/>`);
  for (let lat = -60; lat <= 80; lat += 30) grat.push(`<line x1="0" y1="${py(lat).toFixed(1)}" x2="${MW}" y2="${py(lat).toFixed(1)}"/>`);
  host.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="World map of the renewable energy regulatory score">
    <defs>
      <radialGradient id="seaGlow" cx="52%" cy="44%" r="64%">
        <stop offset="0%" stop-color="${DARK() ? "#17273e" : "#eaf1f9"}"/><stop offset="52%" stop-color="${DARK() ? "#0f1c2e" : "#dfe9f4"}"/><stop offset="100%" stop-color="${DARK() ? "#0a1220" : "#d3dfec"}"/>
      </radialGradient>
      <linearGradient id="landFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${DARK() ? "#2a3d59" : "#e7ebf1"}"/><stop offset="100%" stop-color="${DARK() ? "#1d2b41" : "#dbe0e8"}"/>
      </linearGradient>
      <radialGradient id="vig" cx="50%" cy="48%" r="58%">
        <stop offset="62%" stop-color="rgba(0,0,0,0)"/><stop offset="100%" stop-color="${DARK() ? "rgba(0,0,0,.55)" : "rgba(20,40,70,.12)"}"/>
      </radialGradient>
    </defs>
    <rect width="${MW}" height="${MH}" fill="url(#seaGlow)"/>
    <g stroke="${DARK() ? "#4a6591" : "#9fb3cc"}" stroke-opacity=".16" stroke-width=".6">${grat.join("")}</g>
    <g>${parts.join("")}</g>
    <rect width="${MW}" height="${MH}" fill="url(#vig)" pointer-events="none"/>
  </svg>`;
  host.querySelectorAll(".cty").forEach(el => {
    el.addEventListener("mousemove", ev => showTip(ev, el.dataset.iso));
    el.addEventListener("mouseleave", hideTip);
    el.addEventListener("click", () => { const s = document.getElementById("ctrysel");
      if (s && byIso[el.dataset.iso]) { s.value = el.dataset.iso; showTab("country"); } });
  });
  wireMapZoom(host.querySelector("svg"));
  updateLegend();
}
function updateLegend() {
  const el = document.getElementById("legend");
  if (!el) return;
  const bands = [[80, "80 to 100"], [60, "60 to 79"], [40, "40 to 59"], [20, "20 to 39"], [0, "Below 20"]];
  el.innerHTML = `<span class="lg-t">Renewable energy score</span>` +
    bands.map(([min, label]) => `<span class="lg"><i style="background:${rampHue(bandTone(min + 1))}"></i>${label}</span>`).join("") +
    `<span class="lg"><i style="background:${DARK() ? "#243349" : "#e2e7ee"}"></i>No score</span>`;
}
function showTip(ev, iso) {
  const tip = document.getElementById("maptip");
  const r = byIso[iso];
  if (!tip) return;
  if (!r) { tip.style.display = "none"; return; }
  const w = r.w || {};
  tip.innerHTML = `<b>${r.name}</b><br>Renewable score ${fmt1(sc(r, RE_ALL))}<br>Access ${fmt1(w.access)}% · Losses ${fmt1(w.losses)}%<br>Governance ${fmt2((r.g || {}).rq)}`;
  tip.style.display = "block";
  const b = document.getElementById(MAPID).getBoundingClientRect();
  tip.style.left = Math.min(ev.clientX - b.left + 14, b.width - 190) + "px";
  tip.style.top = Math.max(8, ev.clientY - b.top - 10) + "px";
}
const hideTip = () => { const t = document.getElementById("maptip"); if (t) t.style.display = "none"; };
const toast = m => { const t = document.getElementById("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 1600); };

function wireMapZoom(svg) {
  if (!svg) return;
  const VB = {x: 0, y: 0, w: MW, h: MH}, MIN = MW / 9;
  let drag = null;
  const apply = () => svg.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const toLocal = ev => { const r = svg.getBoundingClientRect();
    return {x: VB.x + (ev.clientX - r.left) / r.width * VB.w, y: VB.y + (ev.clientY - r.top) / r.height * VB.h}; };
  const zoomAt = (cx, cy, k) => {
    const nw = clamp(VB.w * k, MIN, MW), nh = nw * (MH / MW);
    VB.x = clamp(cx - (cx - VB.x) * (nw / VB.w), 0, MW - nw);
    VB.y = clamp(cy - (cy - VB.y) * (nh / VB.h), 0, MH - nh);
    VB.w = nw; VB.h = nh; apply();
  };
  svg.addEventListener("wheel", ev => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault();
    const p = toLocal(ev); zoomAt(p.x, p.y, Math.exp(ev.deltaY * 0.0011)); }, {passive: false});
  svg.addEventListener("pointerdown", ev => { if (ev.button !== 0) return;
    drag = {cx: ev.clientX, cy: ev.clientY, x: VB.x, y: VB.y}; svg.classList.add("drag"); svg.setPointerCapture(ev.pointerId); });
  svg.addEventListener("pointermove", ev => { if (!drag) return; const r = svg.getBoundingClientRect();
    VB.x = clamp(drag.x - (ev.clientX - drag.cx) / r.width * VB.w, 0, MW - VB.w);
    VB.y = clamp(drag.y - (ev.clientY - drag.cy) / r.height * VB.h, 0, MH - VB.h); apply(); });
  const end = () => { drag = null; svg.classList.remove("drag"); };
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  svg.addEventListener("dblclick", () => { VB.x = 0; VB.y = 0; VB.w = MW; VB.h = MH; apply(); });
}

function baseOpt(extra) {
  return Object.assign({
    animationDuration: 400,
    textStyle: {fontFamily: FONT(), color: INK()},
    grid: {left: 56, right: 20, top: 30, bottom: 44, containLabel: true},
    tooltip: {backgroundColor: DARK() ? "#101a2b" : "#ffffff", borderColor: LINE(),
              textStyle: {color: INK(), fontFamily: FONT(), fontSize: 12}},
    xAxis: {axisLine: {lineStyle: {color: LINE()}}, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 11}, splitLine: {show: false}},
    yAxis: {axisLine: {show: false}, axisTick: {show: false}, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 11},
            splitLine: {lineStyle: {color: LINE(), opacity: .55}}},
  }, extra || {});
}
const CH = {};
function chart(id, opt) {
  const el = document.getElementById(id);
  if (!el) return;
  let i = echarts.getInstanceByDom(el);
  if (!i) i = echarts.init(el, null, {renderer: "canvas"});
  i.setOption(opt, true);
  CH[id] = i;
}
const REGIONS = (META.regions || []).filter(Boolean);
const shortRegion = s => s.replace("Middle East, North Africa, Afghanistan & Pakistan", "MENA and Pakistan")
  .replace("Latin America & Caribbean", "Latin America");

function drawInstruments() {
  const rows = Object.keys(LAB).map(code => ({
    code, name: nameOf(code), v: AGG[code] ? AGG[code].World : null,
  })).filter(r => r.v != null).sort((a, b) => a.v - b.v);
  chart("c-instruments", baseOpt({
    grid: {left: 8, right: 48, top: 14, bottom: 26, containLabel: true},
    tooltip: {trigger: "axis", axisPointer: {type: "shadow"}, formatter: p => `${p[0].name}<br>World median ${fmt1(p[0].value)}`},
    xAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "category", data: rows.map(r => r.name), axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    series: [{type: "bar", barMaxWidth: 9,
      data: rows.map(r => ({value: r.v, itemStyle: {color: bandTone(r.v) ? rampHue(bandTone(r.v)) : ACCENT(), borderRadius: [0, 3, 3, 0]}}))}],
  }));
}

function drawPillarRegion() {
  const cats = REGIONS.map(shortRegion);
  const series = PARTS.map((p, i) => ({
    name: p.name, type: "bar", barMaxWidth: 11,
    itemStyle: {color: ["#24508f", "#3a8cc4", "#63b0e6", "#9ad3f7"][i], borderRadius: [3, 3, 0, 0]},
    data: REGIONS.map(rg => (AGG[p.all] ? AGG[p.all][rg] : null)),
  }));
  chart("c-pillar-region", baseOpt({
    legend: {top: 0, textStyle: {color: MUTED(), fontFamily: FONT(), fontSize: 11}},
    grid: {left: 8, right: 16, top: 42, bottom: 34, containLabel: true},
    xAxis: {type: "category", data: cats,
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0, overflow: "break", width: 76}},
    yAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series,
  }));
}

function drawDistribution() {
  const bins = Array.from({length: 10}, (_, i) => i * 10);
  const d = bins.map(b => ROWS.filter(r => { const v = sc(r, RE_ALL); return v != null && v >= b && v < b + 10; }).length);
  chart("c-dist", baseOpt({
    grid: {left: 8, right: 18, top: 26, bottom: 30, containLabel: true},
    xAxis: {type: "category", data: bins.map(b => b + " to " + (b + 9)),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0}},
    yAxis: {type: "value", name: "Countries", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "bar", barMaxWidth: 32,
      data: d.map((v, i) => ({value: v, itemStyle: {color: rampHue(bandTone(bins[i] + 5)), borderRadius: [3, 3, 0, 0]}}))}],
  }));
}

function drawGovernance() {
  const pts = ROWS.filter(r => r.g && r.g.rq != null && sc(r, RE_ALL) != null)
    .map(r => [r.g.rq, sc(r, RE_ALL), r.name, (r.w || {}).pop || 0]);
  chart("c-governance", baseOpt({
    grid: {left: 8, right: 20, top: 26, bottom: 38, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>Regulatory quality ${fmt2(p.data[0])}<br>Renewable score ${fmt1(p.data[1])}`},
    xAxis: {type: "value", name: "Regulatory quality, minus 2.5 to plus 2.5", nameLocation: "middle", nameGap: 30,
            nameTextStyle: {color: MUTED(), fontSize: 11}, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "value", name: "Renewable score", min: 0, max: 100, nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: p => Math.max(5, Math.min(24, Math.sqrt(p[3] / 1e6) * 1.4)),
      itemStyle: {color: ACCENT(), opacity: .5, borderColor: ACCENT(), borderWidth: .5}}],
  }));
}

function drawTopBottom() {
  const scored = ROWS.filter(r => sc(r, RE_ALL) != null).sort((a, b) => sc(b, RE_ALL) - sc(a, RE_ALL));
  const pick = scored.slice(0, 12).concat(scored.slice(-12)).reverse();
  chart("c-topbottom", baseOpt({
    grid: {left: 8, right: 44, top: 14, bottom: 24, containLabel: true},
    xAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "category", data: pick.map(r => r.name), axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    series: [{type: "bar", barMaxWidth: 10,
      data: pick.map(r => ({value: sc(r, RE_ALL), itemStyle: {color: rampHue(bandTone(sc(r, RE_ALL))), borderRadius: [0, 3, 3, 0]}}))}],
  }));
}

function drawLossRank() {
  const top = ROWS.filter(r => r.w && r.w.losses != null).sort((a, b) => b.w.losses - a.w.losses).slice(0, 20).reverse();
  chart("c-loss-rank", baseOpt({
    grid: {left: 8, right: 46, top: 14, bottom: 24, containLabel: true},
    xAxis: {type: "value", splitLine: {lineStyle: {color: LINE(), opacity: .5}},
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, formatter: "{value}%"}},
    yAxis: {type: "category", data: top.map(r => r.name), axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    series: [{type: "bar", barMaxWidth: 10, data: top.map(r => ({
      value: r.w.losses, itemStyle: {color: r.w.losses > 15 ? "#d9534f" : ACCENT(), borderRadius: [0, 3, 3, 0]}}))}],
  }));
}

function drawLossRegion() {
  const meds = REGIONS.map(rg => med(ROWS.filter(r => r.region === rg).map(r => (r.w || {}).losses)));
  const world = med(ROWS.map(r => (r.w || {}).losses));
  chart("c-loss-region", baseOpt({
    grid: {left: 8, right: 18, top: 26, bottom: 38, containLabel: true},
    tooltip: {trigger: "axis", formatter: p => `${p[0].name}<br>Median ${fmt1(p[0].value)}%`},
    xAxis: {type: "category", data: REGIONS.map(shortRegion),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0, overflow: "break", width: 78}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11},
            splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: [{type: "bar", barMaxWidth: 24, data: meds.map(v => v == null ? null : Math.round(v * 100) / 100),
      itemStyle: {color: ACCENT(), borderRadius: [3, 3, 0, 0]},
      markLine: {silent: true, symbol: "none", lineStyle: {color: MUTED(), type: "dashed", width: 1},
        data: [{yAxis: world == null ? 0 : world, label: {formatter: "world median", color: MUTED(), fontSize: 10}}]}}],
  }));
}

function drawLossUse() {
  const pts = ROWS.filter(r => r.w && r.w.losses != null && r.w.kwh_pc != null && r.w.kwh_pc > 0)
    .map(r => [r.w.kwh_pc, r.w.losses, r.name]);
  chart("c-loss-use", baseOpt({
    grid: {left: 8, right: 20, top: 26, bottom: 38, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>${fmtInt(p.data[0])} kWh per person<br>Losses ${fmt1(p.data[1])}%`},
    xAxis: {type: "log", name: "Consumption, kWh per person, log scale", nameLocation: "middle", nameGap: 30,
            nameTextStyle: {color: MUTED(), fontSize: 11}, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10},
            splitLine: {lineStyle: {color: LINE(), opacity: .35}}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: 6, itemStyle: {color: ACCENT(), opacity: .5}}],
  }));
}

function drawAccessBands() {
  const bands = [[0, 25], [25, 50], [50, 75], [75, 95], [95, 101]];
  const cat = bands.map(b => b[0] + " to " + (b[1] - 1) + "%");
  const hi = bands.map(b => ROWS.filter(r => r.w && r.w.access != null && sc(r, RE_ALL) != null && r.w.access >= b[0] && r.w.access < b[1] && sc(r, RE_ALL) >= 60).length);
  const lo = bands.map(b => ROWS.filter(r => r.w && r.w.access != null && sc(r, RE_ALL) != null && r.w.access >= b[0] && r.w.access < b[1] && sc(r, RE_ALL) < 60).length);
  chart("c-access-bands", baseOpt({
    legend: {top: 0, textStyle: {color: MUTED(), fontFamily: FONT(), fontSize: 11}},
    grid: {left: 8, right: 18, top: 42, bottom: 30, containLabel: true},
    xAxis: {type: "category", data: cat, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0}},
    yAxis: {type: "value", name: "Countries", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [
      {name: "Framework 60 or above", type: "bar", stack: "a", barMaxWidth: 38, data: hi, itemStyle: {color: ACCENT()}},
      {name: "Framework below 60", type: "bar", stack: "a", barMaxWidth: 38, data: lo, itemStyle: {color: DARK() ? "#2b4266" : "#c3d3ea"}},
    ],
  }));
}

function drawGovRegion() {
  const meds = REGIONS.map(rg => med(ROWS.filter(r => r.region === rg).map(r => (r.g || {}).rq)));
  chart("c-gov-region", baseOpt({
    grid: {left: 8, right: 18, top: 26, bottom: 38, containLabel: true},
    xAxis: {type: "category", data: REGIONS.map(shortRegion),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0, overflow: "break", width: 78}},
    yAxis: {type: "value", name: "Regulatory quality", nameTextStyle: {color: MUTED(), fontSize: 11},
            splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: [{type: "bar", barMaxWidth: 24, data: meds.map(v => v == null ? null : Math.round(v * 100) / 100),
      itemStyle: {color: ACCENT(), borderRadius: [3, 3, 0, 0]}}],
  }));
}

function drawReVsLosses() {
  const pts = ROWS.filter(r => r.w && r.w.losses != null && r.w.re_elec != null)
    .map(r => [r.w.re_elec, r.w.losses, r.name]);
  chart("c-re-loss", baseOpt({
    grid: {left: 8, right: 20, top: 26, bottom: 38, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>Renewables ${fmt1(p.data[0])}% of electricity<br>Losses ${fmt1(p.data[1])}%`},
    xAxis: {type: "value", name: "Renewables, share of electricity (%)", nameLocation: "middle", nameGap: 30,
            nameTextStyle: {color: MUTED(), fontSize: 11}, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: 6, itemStyle: {color: ACCENT(), opacity: .5}}],
  }));
}

function drawInvestment() {
  const pts = ROWS.filter(r => r.w && r.w.investment != null && sc(r, RE_ALL) != null)
    .map(r => [sc(r, RE_ALL), r.w.investment, r.name]);
  chart("c-invest", baseOpt({
    grid: {left: 8, right: 20, top: 26, bottom: 38, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>Score ${fmt1(p.data[0])}<br>Investment ${fmt1(p.data[1])}% of GDP`},
    xAxis: {type: "value", name: "Renewable score", min: 0, max: 100, nameLocation: "middle", nameGap: 30,
            nameTextStyle: {color: MUTED(), fontSize: 11}, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "value", name: "Gross capital formation, % of GDP", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: 6, itemStyle: {color: ACCENT(), opacity: .5}}],
  }));
}

function initCountryPicker() {
  const sel = document.getElementById("ctrysel");
  const opts = ROWS.filter(r => Object.keys(r.rise || {}).length).sort((a, b) => a.name.localeCompare(b.name));
  sel.innerHTML = opts.map(r => `<option value="${r.iso}">${r.name}</option>`).join("");
  sel.addEventListener("change", () => drawCountry(sel.value));
  drawCountry(sel.value);
}
function kv(host, rows) {
  const el = document.getElementById(host);
  if (!el) return;
  el.innerHTML = rows.map(([k, v]) => `<div class="kvrow"><span class="k">${k}</span><span class="v">${v}</span></div>`).join("");
}
function drawCountry(iso) {
  const r = byIso[iso];
  if (!r) return;
  const w = r.w || {}, g = r.g || {};
  $("#ctrymeta").textContent = [r.region, r.income].filter(Boolean).join(" · ");
  const badge = $("#ctrybadge");
  const tone = bandTone(sc(r, RE_ALL));
  badge.textContent = sc(r, RE_ALL) == null ? "No score" : fmt1(sc(r, RE_ALL)) + " / 100";
  badge.style.background = tone ? rampHue(tone) : "transparent";
  kv("k-frameworks", [
    ["Renewable energy", fmt1(sc(r, "WB_RISE_RE_ALL"))],
    ["Electricity access", fmt1(sc(r, "WB_RISE_EA_ALL"))],
    ["Energy efficiency", fmt1(sc(r, "WB_RISE_EE_ALL"))],
    ["Clean cooking", fmt1(sc(r, "WB_RISE_CC_ALL"))],
    ["Off-grid framework", fmt1(sc(r, "WB_RISE_FRM_OGS"))],
    ["Minigrid framework", fmt1(sc(r, "WB_RISE_FRM_MGRI"))],
  ]);
  kv("k-grid", [
    ["Losses", w.losses == null ? "-" : fmt1(w.losses) + "%"],
    ["Access", w.access == null ? "-" : fmt1(w.access) + "%"],
    ["Rural access", w.access_rural == null ? "-" : fmt1(w.access_rural) + "%"],
    ["Consumption", w.kwh_pc == null ? "-" : fmtInt(w.kwh_pc) + " kWh"],
    ["Renewables in electricity", w.re_elec == null ? "-" : fmt1(w.re_elec) + "%"],
    ["Energy imports", w.energy_imports == null ? "-" : fmt1(w.energy_imports) + "%"],
  ]);
  kv("k-econ", [
    ["Population", fmtMil(w.pop)],
    ["GDP per head", w.gdppc == null ? "-" : "$" + fmtInt(w.gdppc)],
    ["Investment", w.investment == null ? "-" : fmt1(w.investment) + "% of GDP"],
    ["Urban", w.urban == null ? "-" : fmt1(w.urban) + "%"],
    ["Regulatory quality", fmt2(g.rq)],
    ["Government effectiveness", fmt2(g.ge)],
  ]);
  const hist = TR[iso] || {};
  const yrs = Object.keys(hist).map(Number).sort((a, b) => a - b);
  chart("c-ctry-trend", baseOpt({
    grid: {left: 8, right: 20, top: 26, bottom: 28, containLabel: true},
    xAxis: {type: "category", data: yrs.map(String), axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    yAxis: {type: "value", min: 0, max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: yrs.length ? [{type: "line", smooth: true, data: yrs.map(y => hist[y]),
      lineStyle: {color: ACCENT(), width: 2.4}, itemStyle: {color: ACCENT()}, symbolSize: 5,
      areaStyle: {color: {type: "linear", x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [{offset: 0, color: ACCENT() + "55"}, {offset: 1, color: ACCENT() + "00"}]}}}] : [],
  }));
  const codes = ["WB_RISE_RE_ALL", "WB_RISE_EA_ALL", "WB_RISE_EE_ALL", "WB_RISE_CC_ALL", "WB_RISE_FR_GREL", "WB_RISE_ELTN_PL"];
  chart("c-ctry-compare", baseOpt({
    legend: {top: 0, data: ["Country", "Region median", "World median"], textStyle: {color: MUTED(), fontFamily: FONT(), fontSize: 11}},
    grid: {left: 8, right: 18, top: 42, bottom: 54, containLabel: true},
    xAxis: {type: "category", data: codes.map(nameOf),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 9.5, interval: 0, overflow: "break", width: 82}},
    yAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: [
      {name: "Country", type: "bar", barMaxWidth: 15, data: codes.map(c => sc(r, c)), itemStyle: {color: ACCENT(), borderRadius: [3, 3, 0, 0]}},
      {name: "Region median", type: "bar", barMaxWidth: 15, data: codes.map(c => AGG[c] ? AGG[c][r.region] : null),
        itemStyle: {color: DARK() ? "#2b4266" : "#b9d0e9", borderRadius: [3, 3, 0, 0]}},
      {name: "World median", type: "bar", barMaxWidth: 15, data: codes.map(c => AGG[c] ? AGG[c].World : null),
        itemStyle: {color: DARK() ? "#1d3149" : "#dfe8f4", borderRadius: [3, 3, 0, 0]}},
    ],
  }));
}

function buildRegister() {
  const tb = document.getElementById("rtbody");
  if (!tb) return;
  const rows = Object.keys(LAB).map(code => {
    const n = (DATA.instruments.find(i => i.code === code) || {}).countries || 0;
    const world = AGG[code] ? AGG[code].World : null;
    const vals = REGIONS.map(rg => (AGG[code] ? AGG[code][rg] : null)).filter(v => v != null);
    const lo = vals.length ? Math.min(...vals) : null, hi = vals.length ? Math.max(...vals) : null;
    return {code, name: nameOf(code), n, world, spread: lo == null ? null : hi - lo, lo, hi};
  }).sort((a, b) => b.n - a.n);
  tb.innerHTML = rows.map(r => `<tr>
    <td class="l">${r.name}</td><td class="n">${r.n}</td><td class="n">${fmt1(r.world)}</td>
    <td class="n">${r.spread == null ? "-" : fmt1(r.spread)}</td>
    <td class="l">${r.lo == null ? "-" : fmt1(r.lo) + " to " + fmt1(r.hi)}</td>
    <td class="l">${r.code}</td></tr>`).join("");
}

let SORT = {k: "re", dir: -1};
const COLS = [
  ["name", "Country", "l"], ["region", "Region", "l"], ["income", "Income group", "l"],
  ["re", "Renewable score", "n"], ["ea", "Access score", "n"], ["ee", "Efficiency score", "n"],
  ["cc", "Cooking score", "n"], ["grid", "Grid framework", "n"],
  ["losses", "Losses (%)", "n"], ["access", "Access (%)", "n"],
  ["re_elec", "RE electricity (%)", "n"], ["kwh", "kWh per person", "n"],
  ["rq", "Regulatory quality", "n"], ["pop", "Population", "n"],
];
function rowVal(r, k) {
  switch (k) {
    case "re": return sc(r, RE_ALL);
    case "ea": return sc(r, "WB_RISE_EA_ALL");
    case "ee": return sc(r, "WB_RISE_EE_ALL");
    case "cc": return sc(r, "WB_RISE_CC_ALL");
    case "grid": return sc(r, "WB_RISE_FR_GREL");
    case "losses": return (r.w || {}).losses;
    case "access": return (r.w || {}).access;
    case "re_elec": return (r.w || {}).re_elec;
    case "kwh": return (r.w || {}).kwh_pc;
    case "rq": return (r.g || {}).rq;
    case "pop": return (r.w || {}).pop;
    default: return r[k];
  }
}
function buildTable() {
  document.getElementById("thead").innerHTML = "<tr>" + COLS.map(([k, label, kind]) =>
    `<th class="${kind}" data-k="${k}">${label}${SORT.k === k ? (SORT.dir < 0 ? " ▾" : " ▴") : ""}</th>`).join("") + "</tr>";
  const rows = [...ROWS].sort((a, b) => {
    const x = rowVal(a, SORT.k), y = rowVal(b, SORT.k);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === "string" ? x.localeCompare(y) : x - y) * SORT.dir;
  });
  document.getElementById("tbody").innerHTML = rows.map(r => "<tr>" + COLS.map(([k, , kind]) => {
    const v = rowVal(r, k);
    const txt = v == null ? "-" : (k === "pop" ? fmtInt(v) : kind === "n" ? fmt1(v) : v);
    return `<td class="${kind}">${txt}</td>`;
  }).join("") + "</tr>").join("");
  document.querySelectorAll("#thead th").forEach(th => th.addEventListener("click", () => {
    const k = th.dataset.k;
    SORT = {k, dir: SORT.k === k ? -SORT.dir : (th.classList.contains("n") ? -1 : 1)};
    buildTable();
  }));
}

function downloadCSV() {
  const head = COLS.map(c => c[1]);
  const body = [...ROWS].sort((a, b) => (rowVal(b, "re") || 0) - (rowVal(a, "re") || 0))
    .map(r => COLS.map(([k]) => { const v = rowVal(r, k); return v == null ? "" : String(v).replace(/"/g, '""'); })
      .map(v => `"${v}"`).join(","));
  const csv = "\ufeff" + head.join(",") + "\n" + body.join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  a.download = "grid-readiness.csv";
  a.click();
  toast("Downloaded");
}

const TAB_CLAIM = {
  table: "Every country with a regulatory score, a grid loss figure or a governance rating, sortable on any column.",
  country: "One country against its region and the world, with its renewable score traced back to 2010.",
  rules: "Twenty seven regulatory instruments scored out of 100, and where each part of the world stands.",
  grid: "Losses are the clearest measure of how a network performs before new capacity arrives.",
  govern: "A country can write good rules and still fail to enforce them. These are the two measured side by side.",
  register: "The instrument list itself: coverage, world median, and how far the regions diverge.",
};
const PANELS = ["table", "country", "rules", "grid", "govern", "register"];
let CURRENT = "table";
function showTab(id) {
  PANELS.forEach(p => {
    const sec = document.getElementById(p), btn = document.getElementById("tab-" + p), on = p === id;
    if (sec) sec.hidden = !on;
    if (btn) { btn.classList.toggle("on", on); btn.setAttribute("aria-selected", on ? "true" : "false"); }
    if (p === "table") { const w = document.getElementById("tblwrap"); if (w) w.hidden = !on; }
  });
  const sel = document.getElementById("tabsel");
  if (sel) sel.value = id;
  const claim = document.getElementById("claim");
  if (claim) claim.textContent = TAB_CLAIM[id] || "";
  CURRENT = id;
  requestAnimationFrame(() => { paintPanel(id); resizeAll(); });
}
const PANEL_DRAW = {
  country: () => { const s = document.getElementById("ctrysel"); if (s && s.value) drawCountry(s.value); },
  rules: () => { drawInstruments(); drawPillarRegion(); drawDistribution(); drawGovernance(); drawTopBottom(); },
  grid: () => { drawLossRank(); drawLossRegion(); drawLossUse(); drawAccessBands(); },
  govern: () => { drawGovRegion(); drawReVsLosses(); drawInvestment(); },
  register: () => buildRegister(),
  table: () => {},
};
function paintPanel(id) { const f = PANEL_DRAW[id]; if (f) f(); }
function paintAll() { buildKpis(); buildTable(); paintPanel(CURRENT); }
function resizeAll() { Object.values(CH).forEach(i => { try { i.resize(); } catch (e) {} }); }

function syncThemeButton() {
  const dark = DARK();
  const i = document.getElementById("theme-i"), t = document.getElementById("theme-t");
  if (i) i.innerHTML = `<svg class="ic"><use href="#i-${dark ? "sun" : "moon"}"></use></svg>`;
  if (t) t.textContent = dark ? "Light" : "Dark";
}
function applyTheme(mode) {
  document.documentElement.dataset.theme = mode;
  localStorage.setItem("gr-theme", mode);
  syncThemeButton();
  drawMap();
  paintAll();
}
function boot() {
  document.documentElement.dataset.theme = localStorage.getItem("gr-theme") || "dark";
  syncThemeButton();
  document.getElementById("theme").addEventListener("click", () => applyTheme(DARK() ? "light" : "dark"));
  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.id.replace("tab-", ""))));
  const sel = document.getElementById("tabsel");
  if (sel) sel.addEventListener("change", () => showTab(sel.value));
  document.getElementById("dl").addEventListener("click", downloadCSV);
  document.querySelectorAll(".seg button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".seg button").forEach(x => x.classList.remove("on"));
    b.classList.add("on"); FILTER = b.dataset.f; drawMap();
  }));
  buildKpis();
  drawMap();
  initCountryPicker();
  buildTable();
  showTab("table");
  window.addEventListener("resize", resizeAll);
  document.fonts.ready.then(() => { paintPanel(CURRENT); resizeAll(); });
}
document.addEventListener("DOMContentLoaded", boot);
