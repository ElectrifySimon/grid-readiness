import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog, DialogContent } from "@etherealui/react";
import "./index.css";

const FLAGS = () => (window.GRIDRULES && window.GRIDRULES.flags) || {};
const flagOf = iso => FLAGS()[iso] || "";

const MECH = [
  { k: "study", label: "Study step", short: "Study", phrase: "name a study step", yes: "a named study before the queue", no: "none set in this instrument" },
  { k: "clock", label: "Deadline", short: "Deadline", phrase: "fix a deadline", yes: "a fixed period for the operator answer", no: "none fixed" },
  { k: "fee", label: "Fee or guarantee", short: "Fee", phrase: "charge a fee or hold a guarantee", yes: "money charged or held at connection", no: "none charged" },
  { k: "cap", label: "Cap or quota", short: "Cap", phrase: "cap or allocate capacity", yes: "capacity is capped or allocated", no: "none set" },
  { k: "dormant", label: "In force", short: "Not in force", phrase: "not yet in force", yes: "no, waits on commencement", no: "yes, in force today" }
];

const SURF = "bg-[color:var(--surface)] border-[color:var(--line)]";
const INK = "text-[color:var(--ink)]";
const MUTED = "text-[color:var(--muted)]";
const LINE = "border-[color:var(--line)]";

function Row({ r, onOpen }) {
  const f = r.flags || {};
  return (
    <tr
      className={`cursor-pointer border-b ${LINE} hover:bg-[color:var(--surface2)]`}
      onClick={() => onOpen(r)}
      onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(r))}
      tabIndex={0}
      aria-label={`${r.country}, ${r.instrument}`}
    >
      <td className={`py-2.5 pr-3 pl-3 align-top font-semibold ${INK}`}>
        <span className="flex items-center gap-2">
          {flagOf(r.iso) && <img src={flagOf(r.iso)} alt="" width="19" height="13" loading="lazy"
            className="h-[13px] w-[19px] shrink-0 rounded-[2px] object-cover ring-1 ring-black/30" />}
          {r.country}
        </span>
      </td>
      <td className={`py-2.5 pr-3 align-top ${INK}`}>{r.short || r.instrument}</td>
      {MECH.map(m => (
        <td key={m.k} className="py-2.5 text-center align-top">
          {f[m.k]
            ? <span className="text-[color:var(--accent)] font-bold">&#10003;</span>
            : <span className="sr-only">no</span>}
        </td>
      ))}
      <td className={`py-2.5 pr-3 text-center align-top ${MUTED}`}>{r.year || "n.d."}</td>
    </tr>
  );
}

function MobileRow({ r, onOpen }) {
  const f = r.flags || {};
  const on = MECH.filter(m => m.k !== "dormant" && f[m.k]).map(m => m.label.toLowerCase());
  return (
    <button
      type="button"
      onClick={() => onOpen(r)}
      className="flex w-full flex-col justify-center gap-1 border-0 border-b border-[color:var(--line)] bg-transparent px-4 py-2.5 text-left"
    >
      <span className="flex items-baseline gap-2">
        {flagOf(r.iso) && (
          <img src={flagOf(r.iso)} alt="" width="20" height="14" loading="lazy"
            className="h-[14px] w-[20px] shrink-0 self-center rounded-[2px] object-cover" />
        )}
        <span className={`text-[14px] font-semibold leading-tight ${INK}`}>{r.country}</span>
        <span className={`ml-auto shrink-0 text-[11px] tabular-nums ${MUTED}`}>{r.year || "\u00b7"}</span>
      </span>
      <span className={`block truncate pl-[28px] text-[12.5px] leading-snug ${MUTED}`}>{r.short || r.instrument}</span>
      <span className="flex h-[17px] flex-nowrap gap-1 overflow-hidden pl-[28px]">
          {on.map(t => (
            <span key={t} className="rounded-full border border-[color:var(--accent)]/50 px-1.5 py-[1px] text-[10.5px] leading-[15px] text-[color:var(--accent)]">{t}</span>
          ))}
          {f.dormant && (
            <span className="rounded-full border border-rose-400/40 px-1.5 py-[1px] text-[10.5px] leading-[15px] text-rose-300">not yet in force</span>
          )}
      </span>
    </button>
  );
}

function Detail({ r, onClose }) {
  const f = (r && r.flags) || {};
  return (
    <Dialog open={!!r} onOpenChange={o => !o && onClose()}>
      <DialogContent className={`max-h-[86vh] max-w-[720px] overflow-y-auto border ${LINE} ${SURF} ${INK} p-6`}>
        {r && (
          <div>
            <p className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.09em] text-[color:var(--accent)]">
              {flagOf(r.iso) && <img src={flagOf(r.iso)} alt="" width="19" height="13" className="h-[13px] w-[19px] rounded-[2px] object-cover ring-1 ring-black/30" />}
              {r.country}
            </p>
            <h2 className={`text-[19px] font-semibold leading-snug ${INK}`}>{r.instrument}</h2>
            <p className={`mt-1 mb-4 text-[12px] ${MUTED}`}>{r.kind}</p>
            <div className={`grid grid-cols-1 gap-4 border-y ${LINE} py-4 sm:grid-cols-2`}>
              <div><p className={`mb-1 text-[10.5px] uppercase tracking-[0.07em] ${MUTED}`}>What it changes</p>
                <p className={`text-[13px] leading-relaxed ${INK}`}>{r.changes}</p></div>
              <div className="space-y-3">
                <div><p className={`mb-1 text-[10.5px] uppercase tracking-[0.07em] ${MUTED}`}>Access model</p>
                  <p className={`text-[13px] ${INK}`}>{r.model}</p></div>
                <div><p className={`mb-1 text-[10.5px] uppercase tracking-[0.07em] ${MUTED}`}>Status</p>
                  <p className={`text-[13px] ${INK}`}>{r.status}</p></div>
                <div><p className={`mb-1 text-[10.5px] uppercase tracking-[0.07em] ${MUTED}`}>Date</p>
                  <p className={`text-[13px] ${INK}`}>{r.date}</p></div>
              </div>
            </div>
            <p className={`mt-4 mb-2 text-[11px] uppercase tracking-[0.08em] ${MUTED}`}>Five mechanisms</p>
            <ul className="space-y-1.5">
              {MECH.map(m => (
                <li key={m.k} className="flex gap-3 text-[12.5px]">
                  <b className={`min-w-[104px] font-semibold ${INK}`}>{m.label}</b>
                  <span className={f[m.k] ? "text-[color:var(--accent)]" : MUTED}>{f[m.k] ? m.yes : m.no}</span>
                </li>
              ))}
            </ul>
            <p className={`mt-4 text-[11.5px] ${MUTED}`}>
              Source: <a className="text-[color:var(--accent)] underline" href={r.url} target="_blank" rel="noopener">{r.source}</a>
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Register() {
  const rows = (window.GRIDRULES && window.GRIDRULES.rules) || [];
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState({ k: "country", dir: 1 });
  const [open, setOpen] = useState(null);

  const counts = useMemo(
    () => Object.fromEntries(MECH.map(m => [m.k, rows.filter(r => r.flags && r.flags[m.k]).length])),
    [rows]
  );

  const shown = useMemo(() => {
    const base = filter === "all" ? rows : rows.filter(r => r.flags && r.flags[filter]);
    const val = r => (sort.k === "country" ? r.country : sort.k === "instrument" ? (r.short || r.instrument)
      : sort.k === "year" ? (r.year || "") : (r.flags && r.flags[sort.k] ? 0 : 1));
    return base.slice().sort((a, b) => {
      const x = val(a), y = val(b);
      if (typeof x === "number") return (x - y) * sort.dir;
      return String(x).localeCompare(String(y)) * sort.dir;
    });
  }, [rows, filter, sort]);

  const th = (label, k, cls = "") => (
    <th
      scope="col"
      className={`h-8 cursor-pointer select-none whitespace-nowrap px-3 text-left align-middle text-[10.5px] font-semibold uppercase tracking-[0.07em] ${MUTED} ${cls}`}
      onClick={() => setSort(s => ({ k, dir: s.k === k ? -s.dir : 1 }))}
    >
      {label}{sort.k === k ? (sort.dir === 1 ? " \u2191" : " \u2193") : ""}
    </th>
  );

  const dot = on => on
    ? <span className="inline-block h-[9px] w-[9px] align-middle rounded-full bg-[color:var(--accent)]" />
    : null;

  return (
    <div className="w-full">
      <div className="chipscroll mb-1 flex gap-1.5 overflow-x-auto pb-1 md:mb-2 md:flex-wrap md:overflow-visible">
        {[{ k: "all", label: "All", short: "All", n: rows.length },
          ...MECH.map(m => ({ k: m.k, label: m.label, short: m.short, n: counts[m.k] }))].map(m => (
          <button
            key={m.k}
            type="button"
            onClick={() => setFilter(m.k)}
            aria-pressed={filter === m.k}
            className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] ${
              filter === m.k
                ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-[#0b0f14]"
                : "border-[color:var(--line)] bg-transparent text-[color:var(--muted)]"}`}
          >
            <span className="hidden md:inline">{m.label}</span><span className="md:hidden">{m.short}</span>
            <span className={`ml-2 tabular-nums text-[10.5px] ${filter === m.k ? "opacity-75" : "opacity-55"}`}>{m.n}</span>
          </button>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-[2px] border border-[color:var(--line)] md:block">
        <table className="w-full table-fixed border-collapse text-[12.5px]">
          <colgroup>
            <col style={{ width: "22%" }} />
            <col style={{ width: "34%" }} />
            {MECH.map(m => <col key={m.k} style={{ width: "7.6%" }} />)}
            <col style={{ width: "6%" }} />
          </colgroup>
          <thead>
            <tr className="border-b border-[color:var(--line)] bg-[color:var(--surface2)]">
              {th("Country", "country")}
              {th("Instrument", "instrument")}
              {MECH.map(m => (
                <th key={m.k} scope="col"
                  className={`h-8 w-[76px] cursor-pointer select-none px-2 text-center align-middle text-[10.5px] font-semibold uppercase tracking-[0.07em] ${MUTED}`}
                  onClick={() => setSort(s => ({ k: m.k, dir: s.k === m.k ? -s.dir : 1 }))}>
                  {m.k === "dormant" ? "In force" : m.label.split(" ")[0]}
                </th>
              ))}
              {th("Year", "year", "text-right")}
            </tr>
          </thead>
          <tbody>
            {shown.map(r => {
              const f = r.flags || {};
              return (
                <tr key={r.iso} tabIndex={0}
                  onClick={() => setOpen(r)}
                  onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(r))}
                  className="group cursor-pointer border-b border-[color:var(--line)] last:border-0 hover:bg-[color:var(--surface)]">
                  <td className="h-[52px] px-3 align-middle">
                    <span className="flex items-center gap-2.5">
                      {flagOf(r.iso) && <img src={flagOf(r.iso)} alt="" width="19" height="13" loading="lazy"
                        className="h-[13px] w-[19px] shrink-0 rounded-[2px] object-cover" />}
                      <span className={`truncate font-medium ${INK}`}>{r.country}</span>
                    </span>
                  </td>
                  <td className="px-3 align-middle">
                    <span className="block truncate text-[12.5px] text-[color:var(--ink)] opacity-85 group-hover:opacity-100">
                      {r.short || r.instrument}
                    </span>
                    {r.kind && <span className={`mt-0.5 block truncate text-[11.5px] ${MUTED}`}>{r.kind}</span>}
                  </td>
                  {MECH.map(m => (
                    <td key={m.k} className="px-2 text-center align-middle">{dot(f[m.k])}</td>
                  ))}
                  <td className={`px-3 text-right align-middle tabular-nums text-[11px] ${MUTED}`}>{r.year || "\u00b7"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden">
        {shown.map(r => <MobileRow key={r.iso} r={r} onOpen={setOpen} />)}
      </div>

      <Detail r={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function syncDark() {
  const dark = document.documentElement.dataset.theme !== "light";
  document.documentElement.classList.toggle("dark", dark);
}

const host = document.getElementById("ui-root");
if (host) {
  syncDark();
  new MutationObserver(syncDark).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  createRoot(host).render(<Register />);
}
