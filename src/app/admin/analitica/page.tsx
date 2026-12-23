import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { ChartCard, NoData } from "@/components/analytics/card";
import { Funnel, Heatmap, Ranking, Split } from "@/components/analytics/panels";
import { AnalyticsShell } from "@/components/analytics/shell";
import { DAYS, slotLabel } from "@/components/analytics/time";
import { Trend } from "@/components/analytics/trend";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { isRange, RANGES } from "@/lib/analytics-ranges";
import { formatNumber, labels } from "@/lib/format";
import { analyticsReport, type AnalyticsReport } from "@/server/analytics";
import { requireUser } from "@/server/session";

export const metadata = { title: "Analítica" };

/** Hallazgos en lenguaje claro. Con muy pocas visitas no se concluye nada. */
function insights(a: AnalyticsReport): string[] {
  const { sessions } = a.current.totals;
  if (sessions < 20) return [];
  const out: string[] = [];
  let best = { d: 0, s: 0, n: 0 };
  a.heatmap.forEach((row, d) => row.forEach((n, s) => n > best.n && (best = { d, s, n })));
  if (best.n >= 3) out.push(`Buen momento para publicar: ${DAYS[best.d].toLowerCase()}, ${slotLabel(best.s)} Es cuando más lo visitan.`);
  const src = a.sources.find((s) => s.label !== "Directo" && s.label !== "Otros");
  if (src) out.push(`${src.label} trae ${Math.round((src.value / sessions) * 100)} % de las sesiones: es su principal fuente fuera del ingreso directo.`);
  const cold = a.animals.find((x) => x.inquiries === 0 && x.status === "disponible" && x.views >= 5);
  if (cold) out.push(`${cold.name} suma ${cold.views} vistas y ninguna consulta. Revise su precio, fotos y descripción.`);
  return out;
}

export default async function Analitica({ searchParams }: PageProps<"/admin/analitica">) {
  await requireUser();
  const { rango } = await searchParams;
  const range = isRange(rango) ? rango : "30d";
  const a = await analyticsReport(range);
  const tips = insights(a);
  const maxViews = Math.max(1, ...a.animals.map((x) => x.views));

  return (
    <>
      <PageHeader title="Analítica" subtitle={`Qué miran sus visitantes y qué los lleva a consultar. Datos de los ${RANGES[range].long}.`.replace("los últimas", "las últimas")} />
      <AnalyticsShell range={range} live={a.live}>
        {!a.hasData ? (
          <Empty title="Aún no hay visitas" text="Los gráficos aparecen cuando alguien visita el sitio y acepta las cookies analíticas." />
        ) : (
          <div className="grid gap-4">
            <Trend unit={a.unit} starts={a.starts} prevStarts={a.prevStarts} current={a.current} previous={a.previous} />

            {tips.length > 0 && (
              <section className="card p-5 md:p-6">
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="h-4 w-4 text-gold" strokeWidth={1.7} />Para tener en cuenta</h2>
                <ul className="space-y-2 text-sm leading-relaxed text-mist">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
              </section>
            )}

            <div className="grid gap-4 lg:grid-cols-5">
              <Funnel steps={a.funnel} />
              <ChartCard title="Quiénes visitan" className="lg:col-span-2">
                <div className="space-y-7">
                  <Split title="Dispositivo, por sesiones" rows={a.devices} />
                  <Split title="Visitantes nuevos y que regresan" rows={a.audience} />
                  <dl className="grid grid-cols-2 gap-4 border-t border-line pt-5">
                    <div><dt className="text-xs text-mist">Sesiones en la app</dt><dd className="mt-1 text-xl font-semibold">{formatNumber(a.pwaSessions)}</dd></div>
                    <div><dt className="text-xs text-mist">Instalaciones</dt><dd className="mt-1 text-xl font-semibold">{formatNumber(a.installs)}</dd></div>
                  </dl>
                </div>
              </ChartCard>
            </div>

            <ChartCard title="Bovinos con más interés" hint="Vistas de la ficha y consultas recibidas">
              {!a.animals.length ? <NoData>Nadie ha abierto la ficha de un bovino en este período.</NoData> : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-mist">
                    <tr>
                      <th scope="col" className="pb-3 font-medium">Bovino</th>
                      <th scope="col" className="hidden pb-3 font-medium md:table-cell">Estado</th>
                      <th scope="col" className="hidden w-1/4 pb-3 sm:table-cell"><span className="sr-only">Proporción de vistas</span></th>
                      <th scope="col" className="pb-3 pl-3 text-right font-medium">Vistas</th>
                      <th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Visitantes</th>
                      <th scope="col" className="pb-3 pl-3 text-right font-medium">Consultas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {a.animals.map((x) => (
                      <tr key={x.id}>
                        <td className="max-w-40 py-3 pr-3 md:max-w-64">
                          <Link href={`/admin/bovinos/${x.id}`} className="block truncate font-medium hover:text-gold">{x.name}</Link>
                          <span className="block truncate text-xs text-mist">{x.breed}</span>
                        </td>
                        <td className="hidden py-3 pr-3 md:table-cell"><Badge value={x.status} label={labels.status[x.status as keyof typeof labels.status]} /></td>
                        <td className="hidden py-3 sm:table-cell"><div className="h-1.5 rounded-r bg-gold" style={{ width: `${(x.views / maxViews) * 100}%` }} /></td>
                        <td className="py-3 pl-3 text-right tabular-nums">{formatNumber(x.views)}</td>
                        <td className="hidden py-3 pl-3 text-right text-mist tabular-nums sm:table-cell">{formatNumber(x.visitors)}</td>
                        <td className="py-3 pl-3 text-right tabular-nums">{formatNumber(x.inquiries)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </ChartCard>

            <div className="grid gap-4 lg:grid-cols-2">
              <Ranking
                title="De dónde llegan"
                unit="Sesiones y su parte del total"
                tabs={[
                  { label: "Canal", rows: a.channels },
                  { label: "Sitio", rows: a.sources },
                  { label: "Campaña", rows: a.campaigns, empty: "Agregue ?utm_source=instagram&utm_campaign=nombre a los links que comparta y verá aquí cuál funciona mejor." },
                ]}
              />
              <Ranking title="Qué miran" unit="Vistas y su parte de esta lista" tabs={[{ label: "Páginas", rows: a.pages }, { label: "Razas", rows: a.breeds, empty: "Nadie ha abierto la página de una raza en este período." }]} />
            </div>

            <Heatmap grid={a.heatmap} />
            <p className="text-xs leading-relaxed text-mist">
              Solo se cuentan visitantes que aceptaron las cookies analíticas, sin datos personales. Las consultas se cuentan todas; por eso pueden superar las del recorrido.
            </p>
          </div>
        )}
      </AnalyticsShell>
    </>
  );
}
