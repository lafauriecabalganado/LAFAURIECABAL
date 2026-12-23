"use client";
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import { formatNumber } from "@/lib/format";
import { ChartCard, DataTable, NoData } from "./card";
import { DAYS, hourLabel, slotLabel } from "./time";

type Row = { label: string; value: number; href?: string };
const pct = (v: number, total: number) => `${total ? Math.round((v / total) * 100) : 0} %`;

/** Lista ordenada con barras; varias vistas en pestañas. */
export function Ranking({ title, unit, tabs }: { title: string; unit: string; tabs: { label: string; rows: Row[]; empty?: string }[] }) {
  const [i, setI] = useState(0);
  const { rows, empty } = tabs[i];
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <section className="card min-w-0 p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div role="group" aria-label={title} className="flex gap-4 text-xs">
          {tabs.map((t, j) => (
            <button key={t.label} type="button" aria-pressed={i === j} onClick={() => setI(j)} className={clsx("border-b py-1.5 transition-colors", i === j ? "border-gold text-ivory" : "border-transparent text-mist hover:text-ivory")}>{t.label}</button>
          ))}
        </div>
      </div>
      {!rows.length ? <NoData>{empty}</NoData> : (
        <>
          <ul className="space-y-3.5">
            {rows.map((r) => (
              <li key={r.label}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  {r.href ? <Link href={r.href} target="_blank" className="truncate hover:text-gold">{r.label}</Link> : <span className="truncate">{r.label}</span>}
                  <span className="shrink-0 tabular-nums">{formatNumber(r.value)}<span className="ml-2 inline-block w-11 text-right text-xs text-mist">{pct(r.value, total)}</span></span>
                </div>
                <div className="mt-1.5 h-1.5"><div className="h-full rounded-r bg-gold" style={{ width: `${Math.max(0.5, (r.value / max) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-dim">{unit}</p>
        </>
      )}
    </section>
  );
}

export function Funnel({ steps }: { steps: Row[] }) {
  const first = steps[0].value;
  return (
    <ChartCard title="Del ingreso a la consulta" hint="En qué punto se van los visitantes" className="lg:col-span-3">
      {!first ? <NoData /> : (
        <ol className="space-y-5">
          {steps.map((s, i) => {
            const prev = i ? steps[i - 1].value : 0;
            return (
              <li key={s.label}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span>{s.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatNumber(s.value)}</span>
                </div>
                <div className="mt-2 h-3 rounded-r bg-gold/10"><div className="h-full rounded-r bg-gold" style={{ width: `${(s.value / first) * 100}%` }} /></div>
                <p className="mt-1.5 text-xs text-mist">
                  {i ? `${pct(s.value, first)} de las sesiones` : "Total de sesiones"}
                  {i > 1 && prev > 0 && ` · ${pct(s.value, prev)} del paso anterior`}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </ChartCard>
  );
}

/** Porcentajes enteros que suman 100 (método del mayor residuo). */
function shares(values: number[]) {
  const total = values.reduce((s, v) => s + v, 0) || 1;
  const exact = values.map((v) => (v / total) * 100);
  const out = exact.map(Math.floor);
  const order = exact.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]);
  const missing = Math.round(exact.reduce((s, v) => s + v, 0)) - out.reduce((s, v) => s + v, 0);
  for (let i = 0; i < missing; i++) out[order[i][1]]++;
  return out;
}

/** Orden fijo de colores (validado para daltonismo sobre fondo oscuro). */
const PARTS = [["#b88a35", "#070707"], ["#3987e5", "#070707"], ["#199e70", "#070707"]] as const;

export function Split({ title, rows }: { title: string; rows: Row[] }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const share = shares(rows.map((r) => r.value));
  return (
    <div>
      <h3 className="mb-3 text-xs text-mist">{title}</h3>
      {!total ? <p className="text-sm text-dim">Sin datos</p> : (
        <>
          <div role="img" aria-label={rows.map((r, i) => `${r.label}: ${r.value} (${share[i]} %)`).join(", ")} className="flex h-7 gap-0.5">
            {rows.map((r, i) => r.value > 0 && (
              <div key={r.label} title={`${r.label}: ${r.value} (${share[i]} %)`} className="flex min-w-1 items-center rounded px-2 text-xs font-semibold" style={{ flex: `${r.value} 0 0`, background: PARTS[i][0], color: PARTS[i][1], paddingInline: r.value / total < 0.18 ? 0 : undefined }}>
                {r.value / total >= 0.18 && `${share[i]} %`}
              </div>
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-mist">
            {rows.map((r, i) => (
              <li key={r.label} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: PARTS[i][0] }} />{r.label}<span className="text-ivory tabular-nums">{formatNumber(r.value)}</span></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const HEAT = ["#57441f", "#7a5d28", "#a07a34", "#c8a15a", "#ecd6a6"];

export function Heatmap({ grid }: { grid: number[][] }) {
  const [on, setOn] = useState<[number, number] | null>(null);
  const max = Math.max(0, ...grid.flat());
  const color = (v: number) => (v ? HEAT[Math.min(4, Math.ceil((v / max) * 5) - 1)] : "rgb(255 255 255 / 0.04)");
  const n = (v: number) => (v === 1 ? "1 sesión" : `${formatNumber(v)} sesiones`);
  return (
    <ChartCard
      title="Cuándo lo visitan"
      hint="Sesiones por día y hora, en hora de Colombia"
      table={max ? <DataTable head={["Hora", ...DAYS.map((d) => d.slice(0, 3))]} rows={Array.from({ length: 12 }, (_, s) => [slotLabel(s), ...grid.map((r) => r[s])])} /> : undefined}
    >
      {!max ? <NoData /> : (
        <>
          <div className="grid grid-cols-[2rem_repeat(12,minmax(0,1fr))] gap-0.5" onPointerLeave={() => setOn(null)}>
            {grid.map((row, d) => [
              <span key={d} className="self-center text-[11px] text-mist">{DAYS[d].slice(0, 3)}</span>,
              ...row.map((v, s) => (
                <div
                  key={`${d}-${s}`}
                  onPointerEnter={() => setOn([d, s])}
                  onPointerDown={() => setOn([d, s])}
                  className={clsx("h-7 rounded-[4px]", on?.[0] === d && on[1] === s && "ring-2 ring-ivory ring-inset")}
                  style={{ background: color(v) }}
                />
              )),
            ])}
            <span />
            {[0, 3, 6, 9].map((s) => <span key={s} className="col-span-3 pt-1 text-[11px] text-mist">{hourLabel(s * 2)}</span>)}
          </div>
          <div className="mt-4 flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-mist">
            <p aria-live="polite">{on ? <><b className="font-semibold text-ivory">{n(grid[on[0]][on[1]])}</b> · {DAYS[on[0]]}, {slotLabel(on[1])}</> : "Pase o toque una celda para ver el detalle"}</p>
            <p className="flex items-center gap-1.5">Menos {HEAT.map((c) => <i key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />)} Más</p>
          </div>
        </>
      )}
    </ChartCard>
  );
}
