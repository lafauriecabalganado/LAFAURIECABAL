import Link from "next/link";
import { Eye, Smartphone, Timer, Users, Download } from "lucide-react";
import { PageHeader, Section, Stat } from "@/components/admin/ui";
import { analyticsSummary } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Analítica" };

function Bars({ rows }: { rows: { label: string; value: number; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-mist">Sin datos todavía.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between gap-3 text-sm">
            {r.href ? <Link href={r.href} target="_blank" className="truncate hover:text-gold">{r.label}</Link> : <span className="truncate">{r.label}</span>}
            <span className="text-mist tabular-nums">{r.value}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-white/5">
            <div className="h-full rounded-full bg-gradient-to-r from-gold-deep to-gold" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function Analitica({ searchParams }: PageProps<"/admin/analitica">) {
  await requireUser();
  const d = Number((await searchParams).dias);
  const days = [7, 30, 90, 365].includes(d) ? d : 30;
  const a = await analyticsSummary(days);
  const maxDay = Math.max(1, ...a.daily.map((x) => x.views));
  const totalDev = a.devices.reduce((s, x) => s + x.n, 0) || 1;

  return (
    <>
      <PageHeader
        title="Analítica"
        subtitle="Comportamiento de visitantes que aceptaron cookies analíticas. Sin datos personales."
        action={
          <div className="flex gap-1 rounded-full bg-white/5 p-1">
            {[7, 30, 90, 365].map((n) => (
              <Link key={n} href={`/admin/analitica?dias=${n}`} className={`rounded-full px-3 py-1.5 text-xs ${n === days ? "bg-gold text-ink" : "text-mist"}`}>{n === 365 ? "1 año" : `${n} d`}</Link>
            ))}
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Visitantes" value={a.totals.visitors} icon={Users} />
        <Stat label="Páginas vistas" value={a.totals.views} icon={Eye} />
        <Stat label="Tiempo medio" value={`${Math.round(a.totals.avgDuration / 1000)} s`} icon={Timer} />
        <Stat label="Sesiones en la app (PWA)" value={a.totals.pwaSessions} icon={Smartphone} />
        <Stat label="Instalaciones" value={a.totals.installs} icon={Download} />
      </div>

      <Section title="Visitas por día" className="mt-4">
        {a.daily.length ? (
          <div className="flex h-40 items-end gap-1">
            {a.daily.map((x) => (
              <div key={x.day} className="group relative flex-1">
                <div className="rounded-t bg-gradient-to-t from-gold-deep to-gold transition-opacity group-hover:opacity-80" style={{ height: `${(x.views / maxDay) * 150 + 2}px` }} title={`${x.day}: ${x.views}`} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-mist">Sin datos todavía.</p>
        )}
      </Section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Bovinos más vistos"><Bars rows={a.topAnimals.map((x) => ({ label: x.name, value: x.views, href: `/catalogo/${x.slug}` }))} /></Section>
        <Section title="Razas más vistas"><Bars rows={a.topBreeds.map((x) => ({ label: x.name, value: x.views, href: `/razas/${x.slug}` }))} /></Section>
        <Section title="Páginas más vistas"><Bars rows={a.topPages.map((x) => ({ label: x.path, value: x.views }))} /></Section>
        <Section title="Origen del tráfico"><Bars rows={a.sources.map((x) => ({ label: x.source, value: x.n }))} /></Section>
      </div>
      <Section title="Dispositivos" className="mt-4">
        <div className="flex h-3 overflow-hidden rounded-full bg-white/5">
          {a.devices.map((x, i) => (
            <div key={x.device ?? i} style={{ width: `${(x.n / totalDev) * 100}%` }} className={["bg-gold", "bg-gold-soft", "bg-gold-deep"][i % 3]} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-sm text-mist">
          {a.devices.map((x) => <span key={x.device ?? "?"}>{({ mobile: "Celular", tablet: "Tableta", desktop: "Computador" } as Record<string, string>)[x.device ?? ""] ?? "Otro"}: {Math.round((x.n / totalDev) * 100)} %</span>)}
        </div>
      </Section>
    </>
  );
}
