const DATA = window.GRIDRULES || {meta:{}, countries:[], series:{}};
const ROWS = DATA.countries || [];
const META = DATA.meta || {};
const SER = DATA.series || {};
const PILLARS = DATA.pillars || {};
const byIso = Object.fromEntries(ROWS.map(r => [r.iso, r]));
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const $ = s => document.querySelector(s);

const fmtInt = n => n == null ? "-" : new Intl.NumberFormat("en-GB", {maximumFractionDigits: 0}).format(n);
const fmt1 = n => n == null ? "-" : (Math.round(n * 10) / 10).toString();
const fmtMil = n => { if (n == null) return "-"; const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + " billion";
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + " million";
  return fmtInt(n); };
const median = a => { const v = a.filter(x => x != null && isFinite(x)); if (!v.length) return null;
  const s = [...v].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const ACCENT = () => cssVar("--accent");
const INK = () => cssVar("--ink");
const MUTED = () => cssVar("--muted");
const LINE = () => cssVar("--line");
const FONT = () => getComputedStyle(document.body).fontFamily.split(",")[0].replace(/["']/g, "").trim();

/* ------------------------------------------------------------- score bands */
const BANDS = [
  {min: 80, label: "80 to 100", tone: 5},
  {min: 60, label: "60 to 79", tone: 4},
  {min: 40, label: "40 to 59", tone: 3},
  {min: 20, label: "20 to 39", tone: 2},
  {min: 0,  label: "Below 20", tone: 1},
];
const bandOf = v => v == null ? null : BANDS.find(b => v >= b.min);
const rampHue = tone => {
  const light = document.documentElement.dataset.theme === "light";
  const stops = light
    ? ["#dbe6f5", "#a9c6ec", "#6f9fdd", "#3f78c4", "#23529c"]
    : ["#1d2b41", "#26456e", "#2f6398", "#3f8cc9", "#7fc0f2"];
  return stops[tone - 1];
};

/* ------------------------------------------------------------------ KPIs */
function buildKpis() {
  const withRise = ROWS.filter(r => r.rise_re_all != null);
  const high = withRise.filter(r => r.rise_re_all >= 80).length;
  const losses = ROWS.filter(r => r.losses_pct != null);
  const medLoss = median(losses.map(r => r.losses_pct));
  const weak = withRise.filter(r => r.rise_re_all < 40);
  const weakPop = weak.reduce((s, r) => s + (r.pop || 0), 0);
  const cards = [
    ["Countries", fmtInt(ROWS.length), `${withRise.length} scored on the renewable energy framework`],
    ["Median framework score", fmt1(median(withRise.map(r => r.rise_re_all))), "out of 100, " + META.rise_year],
    ["Scoring 80 or above", fmtInt(high), `of ${withRise.length} scored countries`],
    ["Median grid losses", fmt1(medLoss) + "%", `transmission and distribution, ${META.losses_year}`],
    ["People in weak frameworks", fmtMil(weakPop), `in the ${weak.length} countries scoring below 40`],
  ];
  $("#kpis").innerHTML = cards.map(([l, n, s]) =>
    `<div class="kpi"><div class="l">${l}</div><div class="n">${n}</div><div class="sub2">${s}</div></div>`).join("");
}

/* ------------------------------------------------------------------- map */
let FILTER = "all";
const MAPID = "c-map";
const MW = 1000, MH = 500, LAT_TOP = 84, LAT_BOT = -58;
const px = lon => (lon + 180) / 360 * MW;
const py = lat => (LAT_TOP - Math.max(LAT_BOT, Math.min(LAT_TOP, lat))) / (LAT_TOP - LAT_BOT) * MH;

function ringPath(ring) {
  return ring.map((c, i) => (i ? "L" : "M") + px(c[0]).toFixed(1) + " " + py(c[1]).toFixed(1)).join(" ") + "Z";
}
function geoPath(geom) {
  if (!geom) return "";
  if (geom.type === "Polygon") return geom.coordinates.map(ringPath).join(" ");
  if (geom.type === "MultiPolygon") return geom.coordinates.map(p => p.map(ringPath).join(" ")).join(" ");
  return "";
}

function drawMap() {
  const host = document.getElementById(MAPID);
  if (!host) return;
  const parts = [];
  for (const f of window.__GEO__.features) {
    const iso = (f.properties.iso || "").toUpperCase();
    const v = byIso[iso];
    const score = v ? v.rise_re_all : null;
    const band = bandOf(score);
    const fill = band ? rampHue(band.tone) : "url(#landFill)";
    const dim = FILTER === "all" ? false
      : FILTER === "scored" ? score == null
      : FILTER === "high" ? !(score != null && score >= 60)
      : !(score == null || score >= 60);
    parts.push(`<path class="cty${dim ? " dim" : ""}${band ? " lit" : ""}" data-iso="${iso}"
      data-v="${score == null ? "" : score.toFixed(1)}" d="${geoPath(f.geometry)}"
      fill="${fill}" stroke="${document.documentElement.dataset.theme === "light" ? "#ffffff" : "#0a1220"}"
      stroke-width=".55" stroke-linejoin="round"></path>`);
  }
  const dots = ROWS.filter(v => v.dot && v.rise_re_all != null)
    .map(v => `<circle class="dot" data-iso="${v.iso}" cx="${px(v.dot[0]).toFixed(1)}" cy="${py(v.dot[1]).toFixed(1)}"
      r="2.6" fill="${ACCENT()}" stroke="#0a1220" stroke-width=".8"></circle>`).join("");
  const grat = [];
  for (let lon = -180; lon <= 180; lon += 30) grat.push(`<line x1="${px(lon).toFixed(1)}" y1="0" x2="${px(lon).toFixed(1)}" y2="${MH}"/>`);
  for (let lat = -60; lat <= 80; lat += 30) grat.push(`<line x1="0" y1="${py(lat).toFixed(1)}" x2="${MW}" y2="${py(lat).toFixed(1)}"/>`);
  const light = document.documentElement.dataset.theme === "light";
  host.innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="World map of the renewable energy framework score">
    <defs>
      <radialGradient id="seaGlow" cx="52%" cy="44%" r="64%">
        <stop offset="0%" stop-color="${light ? "#eaf1f9" : "#17273e"}"/><stop offset="52%" stop-color="${light ? "#dfe9f4" : "#0f1c2e"}"/><stop offset="100%" stop-color="${light ? "#d3dfec" : "#0a1220"}"/>
      </radialGradient>
      <linearGradient id="landFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${light ? "#e7ebf1" : "#2a3d59"}"/><stop offset="100%" stop-color="${light ? "#dbe0e8" : "#1d2b41"}"/>
      </linearGradient>
      <radialGradient id="vig" cx="50%" cy="48%" r="58%">
        <stop offset="62%" stop-color="rgba(0,0,0,0)"/><stop offset="100%" stop-color="${light ? "rgba(20,40,70,.12)" : "rgba(0,0,0,.55)"}"/>
      </radialGradient>
    </defs>
    <rect width="${MW}" height="${MH}" fill="url(#seaGlow)"/>
    <g stroke="${light ? "#9fb3cc" : "#4a6591"}" stroke-opacity=".16" stroke-width=".6">${grat.join("")}</g>
    <g>${parts.join("")}${dots}</g>
    <rect width="${MW}" height="${MH}" fill="url(#vig)" pointer-events="none"/>
  </svg>`;
  host.querySelectorAll(".cty,.dot").forEach(el => {
    el.addEventListener("mousemove", ev => showTip(ev, el.dataset.iso));
    el.addEventListener("mouseleave", hideTip);
  });
  wireMapZoom(host.querySelector("svg"));
  updateLegend();
}

function updateLegend() {
  const el = document.getElementById("legend");
  if (!el) return;
  el.innerHTML = `<span class="lg-t">Framework score</span>` +
    BANDS.map(b => `<span class="lg"><i style="background:${rampHue(b.tone)}"></i>${b.label}</span>`).join("") +
    `<span class="lg"><i style="background:${document.documentElement.dataset.theme === "light" ? "#e2e7ee" : "#243349"}"></i>No score</span>`;
}

function showTip(ev, iso) {
  const tip = document.getElementById("maptip");
  const v = byIso[iso];
  if (!tip) return;
  if (!v) { tip.style.display = "none"; return; }
  tip.innerHTML = `<b>${v.name}</b><br>Framework ${fmt1(v.rise_re_all)}<br>Losses ${fmt1(v.losses_pct)}%<br>Access ${fmt1(v.access_pct)}%`;
  tip.style.display = "block";
  const host = document.getElementById(MAPID).getBoundingClientRect();
  tip.style.left = Math.min(ev.clientX - host.left + 14, host.width - 170) + "px";
  tip.style.top = Math.max(8, ev.clientY - host.top - 10) + "px";
}
const hideTip = () => { const t = document.getElementById("maptip"); if (t) t.style.display = "none"; };
const toast = m => { const t = document.getElementById("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 1600); };

/* pan and zoom for the choropleth */
function wireMapZoom(svg) {
  if (!svg) return;
  const VB = {x: 0, y: 0, w: MW, h: MH};
  const MIN = MW / 9;
  let drag = null;
  const apply = () => svg.setAttribute("viewBox", `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const toLocal = ev => {
    const r = svg.getBoundingClientRect();
    return {x: VB.x + (ev.clientX - r.left) / r.width * VB.w,
            y: VB.y + (ev.clientY - r.top) / r.height * VB.h};
  };
  const zoomAt = (cx, cy, k) => {
    const nw = clamp(VB.w * k, MIN, MW);
    const nh = nw * (MH / MW);
    VB.x = clamp(cx - (cx - VB.x) * (nw / VB.w), 0, MW - nw);
    VB.y = clamp(cy - (cy - VB.y) * (nh / VB.h), 0, MH - nh);
    VB.w = nw; VB.h = nh; apply();
  };
  svg.addEventListener("wheel", ev => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    const p = toLocal(ev);
    zoomAt(p.x, p.y, Math.exp(ev.deltaY * 0.0011));
  }, {passive: false});
  svg.addEventListener("pointerdown", ev => {
    if (ev.button !== 0) return;
    drag = {cx: ev.clientX, cy: ev.clientY, x: VB.x, y: VB.y};
    svg.classList.add("drag"); svg.setPointerCapture(ev.pointerId);
  });
  svg.addEventListener("pointermove", ev => {
    if (!drag) return;
    const r = svg.getBoundingClientRect();
    VB.x = clamp(drag.x - (ev.clientX - drag.cx) / r.width * VB.w, 0, MW - VB.w);
    VB.y = clamp(drag.y - (ev.clientY - drag.cy) / r.height * VB.h, 0, MH - VB.h);
    apply();
  });
  const end = () => { drag = null; svg.classList.remove("drag"); };
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  svg.addEventListener("dblclick", () => { VB.x = 0; VB.y = 0; VB.w = MW; VB.h = MH; apply(); });
}

/* ----------------------------------------------------------------- charts */
function baseOpt(extra) {
  const o = {
    animationDuration: 420,
    textStyle: {fontFamily: FONT(), color: INK()},
    grid: {left: 56, right: 20, top: 30, bottom: 44, containLabel: true},
    tooltip: {backgroundColor: document.documentElement.dataset.theme === "light" ? "#ffffff" : "#101a2b",
              borderColor: LINE(), textStyle: {color: INK(), fontFamily: FONT(), fontSize: 12}},
    xAxis: {axisLine: {lineStyle: {color: LINE()}}, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 11},
            splitLine: {show: false}},
    yAxis: {axisLine: {show: false}, axisTick: {show: false}, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 11},
            splitLine: {lineStyle: {color: LINE(), opacity: .55}}},
  };
  return Object.assign(o, extra || {});
}
const CH = {};
function chart(id, opt) {
  const el = document.getElementById(id);
  if (!el) return;
  let inst = echarts.getInstanceByDom(el);
  if (!inst) inst = echarts.init(el, null, {renderer: "canvas"});
  inst.setOption(opt, true);
  CH[id] = inst;
}

const REGIONS = [...new Set(ROWS.map(r => (r.region || "").trim()).filter(Boolean))].sort();

/* --------------------------------------------------- regulation tab panels */
function drawPillarByRegion() {
  const cats = REGIONS;
  const pick = {re_all: "Renewable energy", ee_all: "Energy efficiency", ea_all: "Energy access", cc_all: "Clean cooking"};
  const series = Object.entries(pick).map(([k, name], i) => ({
    name, type: "bar", barMaxWidth: 12,
    itemStyle: {color: ["#4a8cff", "#7fb2ff", "#2f6bd0", "#9dc7ff"][i], borderRadius: [3, 3, 0, 0]},
    data: cats.map(rg => {
      const m = median(ROWS.filter(r => (r.region || "").trim() === rg).map(r => r["rise_" + k]));
      return m == null ? null : Math.round(m * 10) / 10;
    }),
  }));
  chart("c-pillar-region", baseOpt({
    legend: {top: 0, textStyle: {color: MUTED(), fontFamily: FONT(), fontSize: 11}},
    grid: {left: 8, right: 16, top: 40, bottom: 34, containLabel: true},
    xAxis: {type: "category", data: cats.map(c => c.replace("Middle East, North Africa, Afghanistan & Pakistan", "MENA and Pakistan").replace("Latin America & Caribbean", "Latin America")),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0, rotate: 0, overflow: "break", width: 78}},
    yAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series,
  }));
}

function drawScoreDist() {
  const bins = Array.from({length: 10}, (_, i) => i * 10);
  const d = bins.map(b => ROWS.filter(r => r.rise_re_all != null && r.rise_re_all >= b && r.rise_re_all < b + 10).length);
  chart("c-score-dist", baseOpt({
    grid: {left: 8, right: 18, top: 24, bottom: 30, containLabel: true},
    xAxis: {type: "category", data: bins.map(b => b + " to " + (b + 9)),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0}},
    yAxis: {type: "value", name: "Countries", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "bar", barMaxWidth: 34, data: d,
      itemStyle: {color: p => rampHue(bandOf(p.name.length ? 100 : 0)?.tone || 3), borderRadius: [3, 3, 0, 0]}}],
  }));
}

function drawTopBottom() {
  const scored = ROWS.filter(r => r.rise_re_all != null).sort((a, b) => b.rise_re_all - a.rise_re_all);
  const pick = scored.slice(0, 12).concat(scored.slice(-12)).reverse();
  chart("c-topbottom", baseOpt({
    grid: {left: 8, right: 40, top: 16, bottom: 22, containLabel: true},
    xAxis: {type: "value", max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "category", data: pick.map(r => r.name),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    series: [{type: "bar", barMaxWidth: 11, data: pick.map(r => ({
        value: Math.round(r.rise_re_all * 10) / 10,
        itemStyle: {color: rampHue(bandOf(r.rise_re_all).tone), borderRadius: [0, 3, 3, 0]}}))}],
  }));
}

function drawScoreVsLoss() {
  const pts = ROWS.filter(r => r.rise_re_all != null && r.losses_pct != null)
    .map(r => [Math.round(r.rise_re_all * 10) / 10, Math.round(r.losses_pct * 100) / 100, r.name, r.pop || 0]);
  chart("c-score-loss", baseOpt({
    grid: {left: 8, right: 20, top: 24, bottom: 30, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>Framework ${p.data[0]}<br>Losses ${p.data[1]}%`},
    xAxis: {type: "value", name: "Framework score", nameLocation: "middle", nameGap: 26,
            nameTextStyle: {color: MUTED(), fontSize: 11}, min: 0, max: 100,
            splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: p => Math.max(5, Math.min(26, Math.sqrt(p[3] / 1e6) * 1.5)),
      itemStyle: {color: ACCENT(), opacity: .55, borderColor: ACCENT(), borderWidth: .6}}],
  }));
}

/* -------------------------------------------------------- grid tab panels */
function drawLossRank() {
  const top = ROWS.filter(r => r.losses_pct != null).sort((a, b) => b.losses_pct - a.losses_pct).slice(0, 20).reverse();
  chart("c-loss-rank", baseOpt({
    grid: {left: 8, right: 46, top: 16, bottom: 22, containLabel: true},
    xAxis: {type: "value", splitLine: {lineStyle: {color: LINE(), opacity: .5}},
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, formatter: "{value}%"}},
    yAxis: {type: "category", data: top.map(r => r.name),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    series: [{type: "bar", barMaxWidth: 11, data: top.map(r => ({
        value: Math.round(r.losses_pct * 100) / 100,
        itemStyle: {color: r.losses_pct > 15 ? "#d9534f" : ACCENT(), borderRadius: [0, 3, 3, 0]}}))}],
  }));
}

function drawLossRegion() {
  const cats = REGIONS;
  const med = cats.map(rg => median(ROWS.filter(r => (r.region || "").trim() === rg).map(r => r.losses_pct)));
  const p25 = cats.map(rg => {
    const v = ROWS.filter(r => (r.region || "").trim() === rg).map(r => r.losses_pct).filter(x => x != null).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length * .25)] : null;
  });
  const p75 = cats.map(rg => {
    const v = ROWS.filter(r => (r.region || "").trim() === rg).map(r => r.losses_pct).filter(x => x != null).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length * .75)] : null;
  });
  chart("c-loss-region", baseOpt({
    grid: {left: 8, right: 18, top: 24, bottom: 40, containLabel: true},
    tooltip: {trigger: "axis", formatter: p => `${p[0].name}<br>Median ${fmt1(p[0].value)}%`},
    xAxis: {type: "category", data: cats.map(c => c.replace("Middle East, North Africa, Afghanistan & Pakistan", "MENA and Pakistan").replace("Latin America & Caribbean", "Latin America")),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0, overflow: "break", width: 78}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11},
            splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: [{type: "bar", barMaxWidth: 26, data: med.map(v => v == null ? null : Math.round(v * 100) / 100),
      itemStyle: {color: ACCENT(), borderRadius: [3, 3, 0, 0]},
      markLine: {silent: true, symbol: "none", lineStyle: {color: MUTED(), type: "dashed", width: 1},
        data: [{yAxis: median(ROWS.map(r => r.losses_pct)), label: {formatter: "median", color: MUTED(), fontSize: 10}}]}}],
  }));
}

function drawLossVsUse() {
  const pts = ROWS.filter(r => r.losses_pct != null && r.kwh_pc != null && r.kwh_pc > 0)
    .map(r => [Math.round(r.kwh_pc), Math.round(r.losses_pct * 100) / 100, r.name]);
  chart("c-loss-use", baseOpt({
    grid: {left: 8, right: 20, top: 24, bottom: 30, containLabel: true},
    tooltip: {trigger: "item", formatter: p => `${p.data[2]}<br>${fmtInt(p.data[0])} kWh per person<br>Losses ${p.data[1]}%`},
    xAxis: {type: "log", name: "Consumption (kWh per person)", nameLocation: "middle", nameGap: 26,
            nameTextStyle: {color: MUTED(), fontSize: 11},
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10},
            splitLine: {lineStyle: {color: LINE(), opacity: .4}}},
    yAxis: {type: "value", name: "Losses (%)", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [{type: "scatter", data: pts, symbolSize: 7,
      itemStyle: {color: ACCENT(), opacity: .5, borderColor: ACCENT(), borderWidth: .5}}],
  }));
}

function drawAccessBands() {
  const bands = [[0, 25], [25, 50], [50, 75], [75, 95], [95, 101]];
  const cat = bands.map(b => b[0] + " to " + (b[1] - 1) + "%");
  const high = bands.map(b => ROWS.filter(r => r.access_pct != null && r.rise_re_all != null && r.access_pct >= b[0] && r.access_pct < b[1] && r.rise_re_all >= 60).length);
  const low = bands.map(b => ROWS.filter(r => r.access_pct != null && r.rise_re_all != null && r.access_pct >= b[0] && r.access_pct < b[1] && r.rise_re_all < 60).length);
  chart("c-access-bands", baseOpt({
    legend: {top: 0, textStyle: {color: MUTED(), fontFamily: FONT(), fontSize: 11}},
    grid: {left: 8, right: 18, top: 40, bottom: 30, containLabel: true},
    xAxis: {type: "category", data: cat, axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10, interval: 0}},
    yAxis: {type: "value", name: "Countries", nameTextStyle: {color: MUTED(), fontSize: 11}},
    series: [
      {name: "Framework 60 or above", type: "bar", stack: "a", barMaxWidth: 40, data: high, itemStyle: {color: ACCENT()}},
      {name: "Framework below 60", type: "bar", stack: "a", barMaxWidth: 40, data: low, itemStyle: {color: document.documentElement.dataset.theme === "light" ? "#c3d3ea" : "#2b4266"}},
    ],
  }));
}

/* ------------------------------------------------------------- country tab */
function initCountryPicker() {
  const sel = document.getElementById("ctrysel");
  sel.innerHTML = ROWS.filter(r => r.rise_re_all != null).sort((a, b) => a.name.localeCompare(b.name))
    .map(r => `<option value="${r.iso}">${r.name}</option>`).join("");
  sel.addEventListener("change", () => drawCountry(sel.value));
  drawCountry(sel.value);
}
function kv(host, rows) {
  document.getElementById(host).innerHTML = rows.map(([k, v, s]) =>
    `<div class="kvrow"><span class="k">${k}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ""}</div>`).join("");
}
function drawCountry(iso) {
  const v = byIso[iso];
  if (!v) return;
  document.getElementById("ctrymeta").textContent = [v.region, v.income].filter(Boolean).join(" · ");
  const band = bandOf(v.rise_re_all);
  document.getElementById("ctrybadge").textContent = band ? band.label : "No score";
  document.getElementById("ctrybadge").style.background = band ? rampHue(band.tone) : "transparent";
  kv("k-rules", [
    ["Renewable energy", fmt1(v.rise_re_all)],
    ["Energy efficiency", fmt1(v.rise_ee_all)],
    ["Energy access", fmt1(v.rise_ea_all)],
    ["Clean cooking", fmt1(v.rise_cc_all)],
  ]);
  kv("k-grid", [
    ["Losses", fmt1(v.losses_pct) + (v.losses_pct == null ? "" : "%")],
    ["Access", fmt1(v.access_pct) + (v.access_pct == null ? "" : "%")],
    ["Consumption", v.kwh_pc == null ? "-" : fmtInt(v.kwh_pc) + " kWh"],
    ["Population", fmtMil(v.pop)],
  ]);
  const hist = (SER["WB_RISE_RE_ALL"] || {})[iso] || {};
  const yrs = Object.keys(hist).map(Number).sort((a, b) => a - b);
  chart("c-ctry-trend", baseOpt({
    grid: {left: 8, right: 18, top: 24, bottom: 28, containLabel: true},
    xAxis: {type: "category", data: yrs.map(String),
            axisLabel: {color: MUTED(), fontFamily: FONT(), fontSize: 10}},
    yAxis: {type: "value", min: 0, max: 100, splitLine: {lineStyle: {color: LINE(), opacity: .5}}},
    series: [{type: "line", smooth: true, data: yrs.map(y => hist[y]),
      lineStyle: {color: ACCENT(), width: 2.4}, itemStyle: {color: ACCENT()},
      areaStyle: {color: {type: "linear", x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [{offset: 0, color: ACCENT() + "55"}, {offset: 1, color: ACCENT() + "00"}]}}}],
  }));
}

/* -------------------------------------------------------------- table tab */
let SORT = {k: "rise_re_all", dir: -1};
const COLS = [
  ["name", "Country", "l"], ["region", "Region", "l"], ["income", "Income group", "l"],
  ["rise_re_all", "Renewable framework", "n"], ["rise_ee_all", "Energy efficiency", "n"],
  ["rise_ea_all", "Energy access", "n"], ["rise_cc_all", "Clean cooking", "n"],
  ["losses_pct", "Losses (%)", "n"], ["access_pct", "Access (%)", "n"],
  ["kwh_pc", "kWh per person", "n"], ["pop", "Population", "n"],
];
function buildTable() {
  document.getElementById("thead").innerHTML = "<tr>" + COLS.map(([k, label, kind]) =>
    `<th class="${kind}" data-k="${k}">${label}${SORT.k === k ? (SORT.dir < 0 ? " ▾" : " ▴") : ""}</th>`).join("") + "</tr>";
  const rows = [...ROWS].sort((a, b) => {
    const x = a[SORT.k], y = b[SORT.k];
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === "string" ? String(x).localeCompare(String(y)) : x - y) * SORT.dir;
  });
  document.getElementById("tbody").innerHTML = rows.map(r => "<tr>" + COLS.map(([k, , kind]) => {
    let val = r[k];
    if (k === "pop") val = fmtInt(val);
    else if (kind === "n") val = val == null ? "-" : fmt1(val);
    return `<td class="${kind}">${val == null ? "-" : val}</td>`;
  }).join("") + "</tr>").join("");
  document.querySelectorAll("#thead th").forEach(th => th.addEventListener("click", () => {
    const k = th.dataset.k;
    SORT = {k, dir: SORT.k === k ? -SORT.dir : (th.classList.contains("n") ? -1 : 1)};
    buildTable();
  }));
}

/* --------------------------------------------------------- model register */
const MODELS = [
  ["Capacity-limited", "The connection is firm up to an agreed capacity and constrained above it.", "United Kingdom, Australia, Spain"],
  ["Time-limited", "Full access for part of the day or year, constrained outside those hours.", "United Kingdom, European Union"],
  ["Dynamic operating envelope", "The export or import limit moves with real-time network conditions.", "Australia, United Kingdom"],
  ["Fully flexible", "Access is curtailed whenever the network needs it, with no firm floor.", "United Kingdom, Spain"],
];
function buildModels() {
  const el = document.getElementById("mtbody");
  if (!el) return;
  el.innerHTML = MODELS.map(([m, d, w]) => `<tr><td class="l">${m}</td><td class="l">${d}</td><td class="l">${w}</td></tr>`).join("");
}

/* ------------------------------------------------------------------- csv */
function downloadCSV() {
  const head = COLS.map(c => c[1]);
  const body = [...ROWS].sort((a, b) => (b.rise_re_all || 0) - (a.rise_re_all || 0))
    .map(r => COLS.map(([k]) => r[k] == null ? "" : String(r[k]).replace(/"/g, '""')).map(v => `"${v}"`).join(","));
  const csv = "\ufeff" + head.join(",") + "\n" + body.join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  a.download = "grid-readiness.csv";
  a.click();
  toast("Downloaded");
}

/* ---------------------------------------------------------------- tabs */
const TAB_CLAIM = {
  table: "Every country with a regulatory score or grid loss figure, sortable by any column.",
  country: "One country against the rest, with its framework score traced back to 2010.",
  rules: "Four regulatory pillars scored out of 100, and how the regions compare.",
  grid: "Losses are the clearest measure of how a network performs before new capacity arrives.",
  models: "Four ways to connect a generator without firm access, and where each is written into rules.",
};
const PANELS = ["table", "country", "rules", "grid", "models"];
function showTab(id) {
  PANELS.forEach(p => {
    const sec = document.getElementById(p);
    const btn = document.getElementById("tab-" + p);
    const on = p === id;
    if (sec) sec.hidden = !on;
    if (btn) { btn.classList.toggle("on", on); btn.setAttribute("aria-selected", on ? "true" : "false"); }
    if (p === "table") { const w = document.getElementById("tblwrap"); if (w) w.hidden = !on; }
  });
  const sel = document.getElementById("tabsel");
  if (sel) sel.value = id;
  const claim = document.getElementById("claim");
  if (claim) claim.textContent = TAB_CLAIM[id] || "";
  requestAnimationFrame(() => { resizeAll(); });
}
function resizeAll() { Object.values(CH).forEach(i => { try { i.resize(); } catch (e) {} }); }

/* --------------------------------------------------------------- shell */
function syncThemeButton() {
  const dark = document.documentElement.dataset.theme === "dark";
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

function paintAll() {
  buildKpis();
  drawPillarByRegion(); drawScoreDist(); drawTopBottom(); drawScoreVsLoss();
  drawLossRank(); drawLossRegion(); drawLossUse(); drawAccessBands();
  const sel = document.getElementById("ctrysel");
  if (sel && sel.value) drawCountry(sel.value);
  buildTable();
}

function boot() {
  document.documentElement.dataset.theme = localStorage.getItem("gr-theme") || "light";
  syncThemeButton();
  document.getElementById("theme").addEventListener("click", () =>
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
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
  buildModels();
  buildTable();
  showTab("table");
  window.addEventListener("resize", resizeAll);
  document.fonts.ready.then(() => { paintAll(); resizeAll(); });
  paintAll();
}

document.addEventListener("DOMContentLoaded", boot);
