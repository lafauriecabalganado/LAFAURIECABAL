import clsx from "clsx";
import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { Badge, Empty } from "@/components/admin/ui";
import { ChartCard, NoData } from "@/components/analytics/card";
import { Funnel, Heatmap, Ranking, Split } from "@/components/analytics/panels";
import { DAYS, slotLabel } from "@/components/analytics/time";
import { Trend } from "@/components/analytics/trend";
import * as m from "@/lib/bi/model";
import { formatNumber, formatPct, labels } from "@/lib/format";
import type { AnalyticsReport } from "@/server/analytics";
import { Bars, NeedData, Note } from "../parts";

const STATES: Record<string, string> = { inicio: "Inicio", catalogo: "Catálogo", ficha: "Ficha de un bovino", razas: "Razas", donadoras: "Donadoras", servicios: "Servicios", contacto: "Contacto", otras: "Otras páginas" };

type Lift = { sure: boolean; up: boolean };
const verdict = (l: Lift) => (l.sure ? (l.up ? "Consultan más" : "Consultan menos") : "Puede ser casualidad");
const tone = (l: Lift) => (l.sure ? (l.up ? "text-ok" : "text-bad") : "text-mist");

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

export function WebView({ report: r, w, b, demo }: { report: AnalyticsReport; w: m.Web; b: m.Business; demo: boolean }) {
  if (!r.hasData) return <Empty title="Aún no hay visitas" text="Los gráficos aparecen cuando alguien visita el sitio y acepta las cookies analíticas." />;
  const a = m.webAnalysis(w, b);
  const best = a.demand.find((d) => d.interest - d.supply > 0.1 && d.views >= 10);
  const tips = insights(r);
  const maxViews = Math.max(1, ...r.animals.map((x) => x.views));
  return (
    <div className="grid grid-cols-1 gap-4">
      <Trend unit={r.unit} starts={r.starts} prevStarts={r.prevStarts} current={r.current} previous={r.previous} />

      {tips.length > 0 && (
        <section className="card p-5 md:p-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="h-4 w-4 text-gold" strokeWidth={1.7} />Para tener en cuenta</h2>
          <ul className="space-y-2 text-sm leading-relaxed text-mist">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Funnel steps={r.funnel} />
        <ChartCard title="Quiénes visitan" className="lg:col-span-2">
          <div className="space-y-7">
            <Split title="Dispositivo, por sesiones" rows={r.devices} />
            <Split title="Visitantes nuevos y que regresan" rows={r.audience} />
            <dl className="grid grid-cols-2 gap-4 border-t border-line pt-5">
              <div><dt className="text-xs text-mist">Sesiones en la app</dt><dd className="mt-1 text-xl font-semibold">{formatNumber(r.pwaSessions)}</dd></div>
              <div><dt className="text-xs text-mist">Instalaciones</dt><dd className="mt-1 text-xl font-semibold">{formatNumber(r.installs)}</dd></div>
            </dl>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Qué tan cerca de consultar está cada página" hint="Probabilidad de terminar en una consulta desde ahí">
          {a.sessions < m.MARKOV_MIN ? <NeedData have={a.sessions} need={m.MARKOV_MIN} unit="visitas">Con 30 visitas verá qué páginas acercan a la gente a consultar y en cuáles se va.</NeedData> : (
            <>
              <Bars rows={a.paths.map((p) => ({ label: STATES[p.state] ?? p.state, hint: `${formatNumber(p.visits)} vistas · ${formatPct(p.exit)} se va desde aquí`, value: p.prob, text: formatPct(p.prob, 1) }))} />
              <Note>Cadena de Markov: sigue los pasos de {formatNumber(a.sessions)} visitas y calcula a dónde lleva cada página, aunque sea varios pasos después.</Note>
            </>
          )}
        </ChartCard>
        <ChartCard title="Tipos de visitante" hint="Según lo que hicieron en el sitio">
          {!a.sessions ? <p className="text-sm text-mist">Sin visitas en este período.</p> : <Bars rows={a.profiles.map((p) => ({ label: p.label, hint: p.help, value: p.value, text: formatNumber(p.value), aside: formatPct(p.value / a.sessions) }))} />}
        </ChartCard>
      </div>

      <ChartCard title="Qué hacen los que consultan" hint={a.sessions ? `En total intenta consultar ${formatPct(a.rate.p, 1)} de las visitas; el valor real está entre ${formatPct(a.rate.lo, 1)} y ${formatPct(a.rate.hi, 1)}` : undefined}>
        {a.sessions < m.LIFT_MIN || a.contacted < 5 ? <NeedData have={a.contacted < 5 ? a.contacted : a.sessions} need={a.contacted < 5 ? 5 : m.LIFT_MIN} unit={a.contacted < 5 ? "visitas que consultan" : "visitas"}>Con más visitas verá qué comportamientos anuncian una consulta y cuáles son casualidad.</NeedData> : (
          <>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-mist"><tr><th scope="col" className="pb-3 font-medium">Comportamiento</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Lo hacen</th><th scope="col" className="pb-3 pl-3 text-right font-medium">No lo hacen</th><th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Conclusión</th></tr></thead>
              <tbody className="divide-y divide-line">
                {a.lifts.map((l) => (
                  <tr key={l.label}>
                    <td className="py-3">{l.label}<span className="block text-xs text-mist">{formatNumber(l.n1)} visitas</span><span className={clsx("block text-xs sm:hidden", tone(l))}>{verdict(l)}</span></td>
                    <td className="py-3 pl-3 text-right tabular-nums">{l.n1 ? formatPct(l.with.p, 1) : "—"}</td><td className="py-3 pl-3 text-right text-mist tabular-nums">{l.n2 ? formatPct(l.without.p, 1) : "—"}</td>
                    <td className={clsx("hidden py-3 pl-3 text-right text-xs sm:table-cell", tone(l))}>{verdict(l)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Note>Prueba exacta de Fisher con corrección de Holm. Muestra qué va junto, no que una cosa cause la otra.</Note>
          </>
        )}
      </ChartCard>

      <ChartCard title="Bovinos con más interés" hint="Vistas de la ficha y consultas recibidas">
        {!r.animals.length ? <NoData>Nadie ha abierto la ficha de un bovino en este período.</NoData> : (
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
              {r.animals.map((x) => (
                <tr key={x.id}>
                  <td className="max-w-40 py-3 pr-3 md:max-w-64">
                    {demo ? <span className="block truncate font-medium">{x.name}</span> : <Link href={`/admin/bovinos/${x.id}`} className="block truncate font-medium hover:text-gold">{x.name}</Link>}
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

      <ChartCard title="Lo que buscan y lo que hay para vender" hint="Interés por raza frente al inventario disponible">
        {!a.demand.length ? <p className="text-sm text-mist">Sin datos en este período.</p> : (
          <>
            {best && <p className="mb-5 text-sm leading-relaxed text-mist"><b className="font-semibold text-ivory">{best.breed}</b> recibe {formatPct(best.interest)} del interés y es {formatPct(best.supply)} de su inventario. Podría faltarle oferta.</p>}
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-mist"><tr><th scope="col" className="pb-3 font-medium">Raza</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Vistas</th><th scope="col" className="w-[30%] pb-3 pl-4 font-medium">Interés</th><th scope="col" className="w-[30%] pb-3 pl-4 font-medium">Inventario</th></tr></thead>
              <tbody className="divide-y divide-line">
                {a.demand.map((d) => (
                  <tr key={d.breed}>
                    <td className="py-3">{d.breed}</td><td className="py-3 pl-3 text-right text-mist tabular-nums">{formatNumber(d.views)}</td>
                    {([["interest", "#b88a35"], ["supply", "#3987e5"]] as const).map(([k, color]) => (
                      <td key={k} className="py-3 pl-4"><span className="flex items-center gap-2"><span className="h-2 min-w-0.5 rounded-r" style={{ width: `${d[k] * 60}%`, background: color }} /><span className="text-xs tabular-nums">{formatPct(d[k])}</span></span></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </ChartCard>
      <div className="grid gap-4 lg:grid-cols-2">
        <Ranking
          title="De dónde llegan"
          unit="Sesiones y su parte del total"
          tabs={[
            { label: "Canal", rows: r.channels },
            { label: "Sitio", rows: r.sources },
            { label: "Campaña", rows: r.campaigns, empty: "Agregue ?utm_source=instagram&utm_campaign=nombre a los links que comparta y verá aquí cuál funciona mejor." },
          ]}
        />
        <Ranking title="Qué miran" unit="Vistas y su parte de esta lista" tabs={[{ label: "Páginas", rows: r.pages }, { label: "Razas", rows: r.breeds, empty: "Nadie ha abierto la página de una raza en este período." }]} />
      </div>

      <Heatmap grid={r.heatmap} />
      <p className="text-xs leading-relaxed text-mist">Solo se cuentan visitantes que aceptaron las cookies analíticas, sin datos personales. Las consultas se cuentan todas; por eso pueden superar las del recorrido.</p>
    </div>
  );
}
