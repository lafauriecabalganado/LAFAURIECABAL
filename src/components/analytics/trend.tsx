"use client";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Download, Minus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatMetric, METRICS, type MetricKey, type MetricValues, type RangeUnit } from "@/lib/analytics-ranges";
import { DataTable, TableToggle } from "./card";
import { fullLabel, isoLabel, tickLabel } from "./time";

type Period = { totals: MetricValues; series: MetricValues[] };
type Props = { unit: RangeUnit; starts: number[]; prevStarts: number[]; current: Period; previous: Period };
const KEYS = Object.keys(METRICS) as MetricKey[];
const H = 280;
const PAD = { top: 16, right: 12, bottom: 28, left: 46 };

function Delta({ k, now, before, comparable }: { k: MetricKey; now: number; before: number; comparable: boolean }) {
  if (!comparable || (!before && METRICS[k].kind !== "percent")) return <span className="text-xs text-dim">Sin período previo</span>;
  const pct = METRICS[k].kind === "percent";
  const d = Math.round(pct ? (now - before) * 100 : ((now - before) / before) * 100);
  const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 text-xs font-medium", d > 0 ? "text-ok" : d < 0 ? "text-bad" : "text-mist")}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {d > 0 ? "+" : ""}{d}{pct ? " pts" : " %"}
    </span>
  );
}

/** Escala con marcas redondas; en conteos nunca usa decimales. */
function scale(max: number, k: MetricKey) {
  const { kind } = METRICS[k];
  if (kind === "percent") return { top: 1, ticks: [0, 0.25, 0.5, 0.75, 1] };
  const steps = kind === "duration" ? [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600] : [];
  const raw = Math.max(max, 1) / 4;
  let step = steps.find((s) => s >= raw);
  if (!step) {
    const mag = 10 ** Math.floor(Math.log10(raw));
    step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!);
  }
  const n = Math.max(2, Math.ceil(max / step));
  return { top: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}
const axis = (k: MetricKey, v: number) => {
  if (METRICS[k].kind === "duration") return v < 60 ? `${v} s` : `${+(v / 60).toFixed(1)} min`;
  return v >= 10_000 ? `${v / 1000} mil` : formatMetric(k, v);
};

export function Trend({ unit, starts, prevStarts, current, previous }: Props) {
  const [k, setK] = useState<MetricKey>("visitors");
  const [asTable, setAsTable] = useState(false);
  const comparable = previous.totals.sessions > 0 || previous.totals.inquiries > 0;

  const empty = (m: MetricKey, p: MetricValues) => METRICS[m].kind !== "number" && !p.sessions;
  const cell = (p: MetricValues) => (empty(k, p) ? "Sin visitas" : formatMetric(k, p[k]));

  const csv = () => {
    const lines = [["Fecha (Colombia)", ...KEYS.map((m) => METRICS[m].label)], ...starts.map((s, i) => [isoLabel(s), ...KEYS.map((m) => (empty(m, current.series[i]) ? "" : String(+current.series[i][m].toFixed(3)).replace(".", ",")))])];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.map((l) => l.join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `analitica-${isoLabel(starts[0]).slice(0, 10)}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="card overflow-hidden">
      <div role="group" aria-label="Indicador del gráfico" className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 xl:grid-cols-6">
        {KEYS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === k}
            title={METRICS[m].help}
            onClick={() => setK(m)}
            className={clsx("relative p-4 text-left transition-colors md:p-5", m === k ? "bg-smoke" : "bg-coal hover:bg-graphite")}
          >
            {m === k && <span className="absolute inset-x-0 top-0 h-0.5 bg-gold" />}
            <span className="block text-xs text-mist">{METRICS[m].label}</span>
            <span className="mt-1.5 block text-2xl font-semibold tracking-tight whitespace-nowrap">{formatMetric(m, current.totals[m])}</span>
            <span className="mt-1 block"><Delta k={m} now={current.totals[m]} before={previous.totals[m]} comparable={comparable} /></span>
          </button>
        ))}
      </div>
      <div className="p-4 md:p-6">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">{METRICS[k].label}</h2>
            <p className="mt-0.5 text-xs text-mist">{METRICS[k].help}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" onClick={csv} aria-label="Descargar CSV" title="Descargar CSV" className="-m-1 grid h-9 w-9 place-items-center rounded-full text-mist transition-colors hover:bg-white/5 hover:text-ivory">
              <Download className="h-4 w-4" strokeWidth={1.7} />
            </button>
            <TableToggle on={asTable} onChange={setAsTable} />
          </div>
        </div>
        {asTable ? (
          <DataTable
            head={["Fecha", "Este período", ...(comparable ? ["Período anterior"] : [])]}
            rows={starts.map((s, i) => [fullLabel(s, unit), cell(current.series[i]), ...(comparable ? [cell(previous.series[i])] : [])])}
          />
        ) : (
          <LineChart k={k} unit={unit} starts={starts} prevStarts={prevStarts} now={current.series} before={comparable ? previous.series : null} />
        )}
        {comparable && !asTable && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mist">
            <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded bg-gold" />Este período</span>
            <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded bg-dim" />Período anterior</span>
          </div>
        )}
      </div>
    </section>
  );
}

function LineChart({ k, unit, starts, prevStarts, now, before }: { k: MetricKey; unit: RangeUnit; starts: number[]; prevStarts: number[]; now: MetricValues[]; before: MetricValues[] | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  // Un promedio sin visitas no es cero: se deja el hueco.
  const isRate = METRICS[k].kind !== "number";
  const pick = (s: MetricValues[]) => s.map((p) => (isRate && !p.sessions ? null : p[k]));
  const a = pick(now);
  const b = before && pick(before);
  const n = a.length;
  const { top, ticks } = scale(Math.max(0, ...a.map((v) => v ?? 0), ...(b ?? []).map((v) => v ?? 0)), k);
  const x = (i: number) => PAD.left + (n === 1 ? 0.5 : i / (n - 1)) * (w - PAD.left - PAD.right);
  const y = (v: number) => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom);

  /** Tramos continuos; un punto aislado se dibuja como marca. */
  const runs = (vals: (number | null)[]) => {
    const out: number[][] = [];
    vals.forEach((v, i) => {
      if (v == null) return;
      if (i && vals[i - 1] != null) out[out.length - 1].push(i);
      else out.push([i]);
    });
    return out;
  };
  const path = (vals: (number | null)[], r: number[]) => r.map((i, j) => `${j ? "L" : "M"}${x(i).toFixed(1)} ${y(vals[i]!).toFixed(1)}`).join("");

  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((w - PAD.left) / 76))));
  const label = (v: number | null) => (v == null ? "Sin visitas" : formatMetric(k, v));
  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const f = (clientX - r.left - PAD.left) / (w - PAD.left - PAD.right);
    setHover(Math.min(n - 1, Math.max(0, Math.round(f * (n - 1)))));
  };
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === "Escape") setHover(null);
    if (!d) return;
    e.preventDefault();
    setHover((h) => Math.min(n - 1, Math.max(0, (h ?? (d > 0 ? -1 : n)) + d)));
  };

  return (
    <div ref={box} className="relative" style={{ height: H }}>
      <svg
        width={w}
        height={H}
        role="img"
        tabIndex={0}
        aria-label={`${METRICS[k].label} por ${unit === "hour" ? "hora" : unit === "day" ? "día" : "semana"}. Use las flechas para recorrer los valores.`}
        className="block touch-pan-y"
        onPointerMove={(e) => move(e.clientX)}
        onPointerDown={(e) => move(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={key}
        onBlur={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255 / 0.07)" />
            <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-mist text-[11px] tabular-nums">{axis(k, t)}</text>
          </g>
        ))}
        {/* Se rotula de derecha a izquierda para que la fecha más reciente siempre aparezca. */}
        {starts.map((s, i) => (n - 1 - i) % every === 0 && (
          <text key={s} x={x(i)} y={H - 8} textAnchor={i === n - 1 ? "end" : x(i) < PAD.left + 20 ? "start" : "middle"} className="fill-mist text-[11px]">{tickLabel(s, unit)}</text>
        ))}
        {b && runs(b).map((r) => r.length > 1
          ? <path key={r[0]} d={path(b, r)} fill="none" stroke="var(--color-dim)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          : <circle key={r[0]} cx={x(r[0])} cy={y(b[r[0]]!)} r={3} fill="var(--color-dim)" />)}
        {runs(a).map((r) => r.length > 1 ? (
          <g key={r[0]}>
            <path d={`${path(a, r)}L${x(r.at(-1)!)} ${y(0)}L${x(r[0])} ${y(0)}Z`} fill="var(--color-gold)" opacity={0.1} />
            {/* El último punto está en curso: su tramo va punteado para que no parezca una caída. */}
            {(r.at(-1) === n - 1 ? [r.slice(0, -1), r.slice(-2)] : [r]).map((seg, j) => seg.length > 1 && (
              <path key={j} d={path(a, seg)} fill="none" stroke="var(--color-gold)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={j ? "2 5" : undefined} />
            ))}
          </g>
        ) : <circle key={r[0]} cx={x(r[0])} cy={y(a[r[0]]!)} r={4} fill="var(--color-gold)" />)}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="rgb(255 255 255 / 0.25)" />
            {b?.[hover] != null && <circle cx={x(hover)} cy={y(b[hover]!)} r={4} fill="var(--color-dim)" stroke="var(--color-coal)" strokeWidth={2} />}
            {a[hover] != null && <circle cx={x(hover)} cy={y(a[hover]!)} r={5} fill="var(--color-gold)" stroke="var(--color-coal)" strokeWidth={2} />}
          </g>
        )}
      </svg>
      {hover != null && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-line bg-smoke px-3 py-2.5 text-xs whitespace-nowrap shadow-xl shadow-black/50"
          style={x(hover) > w / 2 ? { right: w - x(hover) + 12 } : { left: x(hover) + 12 }}
        >
          <p className="flex items-center gap-2"><i className="h-0.5 w-3 rounded bg-gold" /><b className="text-sm font-semibold text-ivory">{label(a[hover])}</b></p>
          <p className="mt-0.5 pl-5 text-mist">{fullLabel(starts[hover], unit)}{hover === n - 1 && " · en curso"}</p>
          {b && (
            <>
              <p className="mt-2 flex items-center gap-2"><i className="h-0.5 w-3 rounded bg-dim" /><b className="font-semibold text-ivory">{label(b[hover])}</b></p>
              <p className="mt-0.5 pl-5 text-mist">{fullLabel(prevStarts[hover], unit)}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
