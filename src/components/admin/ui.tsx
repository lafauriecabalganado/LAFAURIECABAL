import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
      <div>
        <h1 className="font-display text-3xl md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mist">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon, href }: { label: string; value: React.ReactNode; hint?: string; icon?: LucideIcon; href?: string }) {
  const body = (
    <div className="card h-full p-5 transition-colors hover:border-gold/25">
      <div className="flex items-center justify-between">
        <span className="text-xs text-mist">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-gold" strokeWidth={1.7} />}
      </div>
      <p className="font-display mt-3 text-3xl tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-dim">{hint}</p>}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

const tones: Record<string, string> = {
  programado: "bg-gold/15 text-gold", en_proceso: "bg-warn/15 text-warn", terminado: "bg-ok/15 text-ok", cancelado: "bg-white/10 text-mist",
  por_confirmar: "bg-warn/15 text-warn", prenada: "bg-ok/15 text-ok", vacia: "bg-white/10 text-mist", pendiente: "bg-warn/15 text-warn", negativo: "bg-ok/15 text-ok", positivo: "bg-bad/15 text-bad",
  sin_contactar: "bg-white/10 text-mist", contactado: "bg-sky-400/15 text-sky-300", negociacion: "bg-warn/15 text-warn", interesado: "bg-ok/15 text-ok", no_contactar: "bg-bad/15 text-bad",
  disponible: "bg-ok/15 text-ok", activo: "bg-ok/15 text-ok", pagada: "bg-ok/15 text-ok", entregada: "bg-ok/15 text-ok", convertida: "bg-ok/15 text-ok",
  reservado: "bg-warn/15 text-warn", reservada: "bg-warn/15 text-warn", prospecto: "bg-gold/15 text-gold", cotizada: "bg-gold/15 text-gold", nueva: "bg-gold/15 text-gold", en_gestion: "bg-warn/15 text-warn",
  vendido: "bg-white/10 text-mist", inactivo: "bg-white/10 text-dim", no_disponible: "bg-white/10 text-dim", cancelada: "bg-bad/15 text-bad", descartada: "bg-white/10 text-dim",
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={clsx("chip !border-0", tones[value])}>{label ?? value}</span>;
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center p-12 text-center">
      <p className="font-display text-2xl">{title}</p>
      {text && <p className="mt-2 max-w-sm text-sm text-mist">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Field({ label, name, error, className, children }: { label: string; name?: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-bad">{error}</p>}
    </div>
  );
}

export function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("card p-5 md:p-6", className)}>
      <h2 className="eyebrow mb-5">{title}</h2>
      {children}
    </section>
  );
}

/** Filtros en fila: en celular se deslizan. */
export function Chips({ label, items }: { label: string; items: { label: string; href: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
      {items.map((i) => <Link key={i.href} href={i.href} aria-current={i.on ? "true" : undefined} className={clsx("chip !min-h-11 shrink-0 !px-4 md:!min-h-9", i.on && "!bg-gold !text-ink")}>{i.label}</Link>)}
    </nav>
  );
}
