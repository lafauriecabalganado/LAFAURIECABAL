import clsx from "clsx";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { shortCop } from "@/lib/format";

/** Cambio frente al período anterior. `good="down"` cuando bajar es bueno (gastos). */
export function Delta({ now, before, good = "up", points = false }: { now: number; before: number; good?: "up" | "down"; points?: boolean }) {
  if (!points && before < 0) return <span className="text-xs text-mist">Antes: {shortCop(before)}</span>;
  if (!points && before === 0) return <span className="text-xs text-dim">Sin período previo</span>;
  const d = Math.round(points ? (now - before) * 100 : ((now - before) / before) * 100);
  const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 text-xs font-medium", !d ? "text-mist" : d > 0 === (good === "up") ? "text-ok" : "text-bad")}>
      <Icon className="h-3.5 w-3.5" aria-hidden />{d > 0 ? "+" : ""}{d}{points ? " pts" : " %"}
    </span>
  );
}

export function Kpi({ label, value, hint, children }: { label: string; value: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-coal p-4 md:p-5">
      <dt className="text-xs text-mist">{label}</dt>
      <dd>
        <span className="mt-1.5 block text-xl font-semibold tracking-tight whitespace-nowrap md:text-2xl">{value}</span>
        {children && <span className="mt-1 block">{children}</span>}
        {hint && <span className="mt-1 block text-xs text-dim">{hint}</span>}
      </dd>
    </div>
  );
}
export const KpiRow = ({ children, className }: { children: React.ReactNode; className?: string }) => <dl className={clsx("card grid grid-cols-2 gap-px overflow-hidden !bg-line", className)}>{children}</dl>;

export type Bar = { label: string; hint?: string; value: number; text: string; aside?: string; href?: string; lo?: number; hi?: number };

/** Barras horizontales. Con `lo` y `hi` dibuja además el rango probable del dato. */
export function Bars({ rows, max }: { rows: Bar[]; max?: number }) {
  const top = max ?? Math.max(1e-9, ...rows.map((r) => r.hi ?? r.value));
  const w = (v: number) => `${Math.min(100, (Math.max(0, v) / top) * 100)}%`;
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0">{r.href ? <Link href={r.href} className="hover:text-gold">{r.label}</Link> : r.label}{r.hint && <span className="block text-xs text-mist">{r.hint}</span>}</span>
            <span className="shrink-0 tabular-nums">{r.text}{r.aside && <span className="ml-2 text-xs text-mist">{r.aside}</span>}</span>
          </div>
          <div className="relative mt-1.5 h-2 rounded-r bg-white/[0.04]">
            <div className="h-full rounded-r bg-gold" style={{ width: w(r.value) }} />
            {r.lo != null && r.hi != null && <div className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded bg-ivory/70" style={{ left: w(r.lo), width: `calc(${w(r.hi)} - ${w(r.lo)})` }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Un modelo sin datos suficientes dice qué falta, en vez de inventar un resultado. */
export function NeedData({ have, need, unit, children }: { have: number; need: number; unit: string; children: React.ReactNode }) {
  const v = Math.min(have, need);
  return (
    <div className="flex h-full min-h-40 flex-col justify-center">
      <p className="text-sm leading-relaxed text-mist">{children}</p>
      <div className="mt-4 h-1.5 rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gold" style={{ width: `${(v / need) * 100}%` }} /></div>
      <p className="mt-2 text-xs text-dim">{v} de {need} {unit}</p>
    </div>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-mist">{children}</p>;
