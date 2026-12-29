"use client";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { formatNumber, formatPct, shortCop } from "@/lib/format";

const A = "#b88a35";
const B = "#3987e5";
const GRID = "rgb(255 255 255 / 0.07)";

/** Ancho real del contenedor para dibujar sin deformar el texto. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceTop(max: number) {
  const raw = Math.max(max, 1) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const n = Math.max(1, Math.ceil(max / step));
  return { top: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}

function Tip({ x, w, children }: { x: number; w: number; children: React.ReactNode }) {
  return (
    <div role="status" className="pointer-events-none absolute top-1 z-10 rounded-xl border border-line bg-smoke px-3 py-2.5 text-xs whitespace-nowrap shadow-xl shadow-black/50" style={x > w / 2 ? { right: w - x + 14 } : { left: x + 14 }}>
      {children}
    </div>
  );
}
const Key = ({ color, dashed, children }: { color: string; dashed?: boolean; children: React.ReactNode }) => (
  <span className="flex items-center gap-2"><i className={clsx("h-2.5 w-2.5 rounded-[3px]", dashed && "border border-dashed")} style={dashed ? { borderColor: color } : { background: color }} />{children}</span>
);

/** Recorrido con puntero y flechas, igual en todos los gráficos de columnas. */
function useCursor(n: number, at: (px: number) => number) {
  const [on, setOn] = useState<number | null>(null);
  const move = (e: React.PointerEvent<SVGSVGElement>) => setOn(Math.min(n - 1, Math.max(0, at(e.clientX - e.currentTarget.getBoundingClientRect().left))));
  const props = {
    tabIndex: 0,
    onPointerMove: move,
    onPointerDown: move,
    onPointerLeave: () => setOn(null),
    onBlur: () => setOn(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (e.key === "Escape") setOn(null);
      if (!d) return;
      e.preventDefault();
      setOn((h) => Math.min(n - 1, Math.max(0, (h ?? (d > 0 ? -1 : n)) + d)));
    },
  };
  return [on, props] as const;
}

export type Column = { label: string; full: string; a: number | null; b?: number; est?: { value: number; lo: number; hi: number } };

/** Columnas por mes: una o dos series y, si hay, la proyección con su rango probable. */
export function Columns({ data, names, label }: { data: Column[]; names: [string, string?]; label: string }) {
  const [ref, w] = useWidth();
  const H = 260;
  const P = { t: 12, r: 4, b: 26, l: 58 };
  const slot = (w - P.l - P.r) / data.length;
  const [on, cursor] = useCursor(data.length, (px) => Math.floor((px - P.l) / slot));
  const { top, ticks } = niceTop(Math.max(0, ...data.flatMap((d) => [d.a ?? 0, d.b ?? 0, d.est?.hi ?? 0])));
  const y = (v: number) => H - P.b - (v / top) * (H - P.t - P.b);
  const two = !!names[1];
  const bar = Math.min(two ? 14 : 26, (slot * 0.68) / (two ? 2 : 1));
  const every = Math.ceil(34 / slot);
  const col = (x: number, v: number, color: string) => v > 0 && <path d={`M${x} ${y(0)}V${y(v) + 4}q0 -4 4 -4h${bar - 8}q4 0 4 4V${y(0)}Z`} fill={color} />;
  const hasEst = data.some((d) => d.est);
  return (
    <>
      <div ref={ref} className="relative" style={{ height: H }}>
        <svg width={w} height={H} role="img" aria-label={`${label}. Use las flechas para recorrer los valores.`} className="block touch-pan-y" {...cursor}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={P.l} x2={w - P.r} y1={y(t)} y2={y(t)} stroke={GRID} />
              <text x={P.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-mist text-[11px]">{t ? shortCop(t) : "0"}</text>
            </g>
          ))}
          {on != null && <rect x={P.l + on * slot} y={P.t} width={slot} height={H - P.t - P.b} fill="rgb(255 255 255 / 0.05)" />}
          {data.map((d, i) => {
            const mid = P.l + (i + 0.5) * slot;
            const x = two ? mid - bar - 1 : mid - bar / 2;
            return (
              <g key={d.full}>
                {d.est && (
                  <>
                    <rect x={x} y={y(d.est.value)} width={bar} height={Math.max(0, y(0) - y(d.est.value))} rx={3} fill={A} fillOpacity={0.12} stroke={A} strokeDasharray="3 3" />
                    <line x1={mid} x2={mid} y1={y(d.est.lo)} y2={y(d.est.hi)} stroke="var(--color-gold-soft)" strokeWidth={1.5} />
                    {[d.est.lo, d.est.hi].map((v, j) => <line key={j} x1={mid - 4} x2={mid + 4} y1={y(v)} y2={y(v)} stroke="var(--color-gold-soft)" strokeWidth={1.5} />)}
                  </>
                )}
                {d.a != null && col(x, d.a, A)}
                {two && col(mid + 1, d.b ?? 0, B)}
                {(data.length - 1 - i) % every === 0 && <text x={mid} y={H - 7} textAnchor="middle" className="fill-mist text-[11px]">{d.label}</text>}
              </g>
            );
          })}
        </svg>
        {on != null && (
          <Tip x={P.l + (on + 0.5) * slot} w={w}>
            <p className="mb-1.5 text-mist">{data[on].full}</p>
            {data[on].a != null && <p className="flex items-center gap-2 text-ivory"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: A }} /><b className="font-semibold">{shortCop(data[on].a!)}</b><span className="text-mist">{names[0]}</span></p>}
            {two && <p className="mt-1 flex items-center gap-2 text-ivory"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: B }} /><b className="font-semibold">{shortCop(data[on].b ?? 0)}</b><span className="text-mist">{names[1]}</span></p>}
            {data[on].est && <p className="mt-1 text-mist">Proyección: <b className="font-semibold text-ivory">{shortCop(data[on].est!.value)}</b><br />Entre {shortCop(data[on].est!.lo)} y {shortCop(data[on].est!.hi)}</p>}
          </Tip>
        )}
      </div>
      {(two || hasEst) && (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-mist">
          <Key color={A}>{names[0]}</Key>
          {two && <Key color={B}>{names[1]}</Key>}
          {hasEst && <Key color={A} dashed>Proyección y rango del 80 %</Key>}
        </div>
      )}
    </>
  );
}

/** Reparto de los resultados simulados de los negocios abiertos. */
export function Outcomes({ bins, p10, p90 }: { bins: { from: number; to: number; share: number }[]; p10: number; p90: number }) {
  const [ref, w] = useWidth();
  const H = 120;
  const slot = w / bins.length;
  const [on, cursor] = useCursor(bins.length, (px) => Math.floor(px / slot));
  const max = Math.max(...bins.map((b) => b.share));
  return (
    <div ref={ref} className="relative">
      <svg width={w} height={H} role="img" aria-label={`Simulación: en 8 de cada 10 casos entran entre ${shortCop(p10)} y ${shortCop(p90)}.`} className="block touch-pan-y" {...cursor}>
        {bins.map((b, i) => {
          const h = (b.share / max) * (H - 26);
          const likely = b.to > p10 && b.from < p90;
          return b.share > 0 && <rect key={i} x={i * slot + 1} y={H - 20 - h} width={slot - 2} height={h} rx={3} fill={A} opacity={on === i ? 1 : likely ? 0.85 : 0.3} />;
        })}
        <line x1={0} x2={w} y1={H - 20} y2={H - 20} stroke={GRID} />
        <text x={0} y={H - 5} className="fill-mist text-[11px]">{shortCop(bins[0].from)}</text>
        <text x={w} y={H - 5} textAnchor="end" className="fill-mist text-[11px]">{shortCop(bins.at(-1)!.to)}</text>
      </svg>
      {on != null && (
        <Tip x={(on + 0.5) * slot} w={w}><b className="font-semibold text-ivory">{formatPct(bins[on].share, 1)}</b> <span className="text-mist">de los casos<br />entre {shortCop(bins[on].from)} y {shortCop(bins[on].to)}</span></Tip>
      )}
    </div>
  );
}

/** Curva de Kaplan-Meier: parte del inventario que sigue sin venderse según los días publicado. */
export function StepCurve({ curve, end, median }: { curve: { t: number; s: number }[]; end: number; median: number | null }) {
  const [ref, w] = useWidth();
  const H = 220;
  const P = { t: 10, r: 8, b: 26, l: 42 };
  const x = (t: number) => P.l + (t / Math.max(1, end)) * (w - P.l - P.r);
  const y = (s: number) => P.t + (1 - s) * (H - P.t - P.b);
  const step = [7, 15, 30, 60, 90, 180, 365, 730].find((s) => end / s <= 6) ?? Math.ceil(end / 5);
  const N = 60;
  const [on, cursor] = useCursor(N + 1, (px) => Math.round(((px - P.l) / (w - P.l - P.r)) * N));
  const day = on == null ? 0 : Math.round((on / N) * end);
  const left = curve.findLast((c) => c.t <= day)!.s;
  const d = curve.map((c, i) => (i ? `H${x(c.t)}V${y(c.s)}` : `M${x(0)} ${y(1)}`)).join("") + `H${x(end)}`;
  return (
    <div ref={ref} className="relative" style={{ height: H }}>
      <svg width={w} height={H} role="img" aria-label={`Bovinos sin vender según los días publicados.${median != null ? ` La mitad se vende en ${median} días.` : ""}`} className="block touch-pan-y" {...cursor}>
        {[0, 0.5, 1].map((s) => (
          <g key={s}>
            <line x1={P.l} x2={w - P.r} y1={y(s)} y2={y(s)} stroke={GRID} />
            <text x={P.l - 8} y={y(s)} dy="0.32em" textAnchor="end" className="fill-mist text-[11px]">{formatPct(s)}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step).map((t) => <text key={t} x={x(t)} y={H - 7} textAnchor={t ? "middle" : "start"} className="fill-mist text-[11px]">{t ? `${t} d` : "0"}</text>)}
        <path d={`${d}V${y(0)}H${x(0)}Z`} fill={A} opacity={0.1} />
        <path d={d} fill="none" stroke="var(--color-gold)" strokeWidth={2} />
        {median != null && <line x1={x(median)} x2={x(median)} y1={y(0.5)} y2={y(0)} stroke="var(--color-gold-soft)" strokeDasharray="3 4" />}
        {on != null && <><line x1={x(day)} x2={x(day)} y1={P.t} y2={H - P.b} stroke="rgb(255 255 255 / 0.25)" /><circle cx={x(day)} cy={y(left)} r={5} fill="var(--color-gold)" stroke="var(--color-coal)" strokeWidth={2} /></>}
      </svg>
      {on != null && <Tip x={x(day)} w={w}><b className="font-semibold text-ivory">{formatPct(1 - left)} vendido</b> <span className="text-mist">a los {formatNumber(day)} días</span></Tip>}
    </div>
  );
}
