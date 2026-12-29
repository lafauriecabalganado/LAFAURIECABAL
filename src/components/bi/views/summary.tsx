import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { ChartCard, DataTable } from "@/components/analytics/card";
import { Badge } from "@/components/admin/ui";
import { monthLabel, type Range } from "@/lib/bi/dates";
import * as m from "@/lib/bi/model";
import { formatDate, formatNumber, formatPct, labels, shortCop } from "@/lib/format";
import { Columns, Outcomes, StepCurve, type Column } from "../charts";
import { Bars, Delta, Kpi, KpiRow, NeedData, Note } from "../parts";

const MODELS = {
  promedio: "Sus ventas no muestran tendencia clara, así que proyecta el promedio.",
  nivel: "Da más peso a los meses recientes.",
  tendencia: "Sigue el nivel reciente y la tendencia, que se va suavizando.",
};

export function Summary({ b, r, web, tasks, admin, demo }: { b: m.Business; r: Range; web: { now: m.WebTotals; before: m.WebTotals }; tasks: m.Task[]; admin: boolean; demo: boolean }) {
  const now = m.statement(b, r.from, r.to);
  const before = m.statement(b, r.prevFrom, r.prevTo);
  const pipe = m.pipeline(b);
  const due = m.receivables(b);
  const stock = m.inventory(b);
  const fc = m.salesForecast(b);
  const ttl = m.timeToSell(b);
  const months = m.monthly(b, 12);
  const data: Column[] = months.map((x) => ({ label: monthLabel(x.month), full: monthLabel(x.month, true), a: x.income }));
  if (fc.ready)
    fc.points.forEach((p, i) => {
      const est = { value: p.value, lo: p.lo, hi: p.hi };
      if (i) data.push({ label: monthLabel(p.month), full: monthLabel(p.month, true), a: null, est });
      else data[data.length - 1].est = est;
    });
  const breeds = m.byBreed(b, r.from, r.to);
  const last = b.sales.slice(-6).reverse();

  return (
    <div className="grid grid-cols-1 gap-4">
      <section className="card p-5 md:p-6">
        <h2 className="text-sm font-semibold">Para hacer hoy</h2>
        {!tasks.length ? <p className="mt-4 flex items-center gap-2 text-sm text-mist"><CircleCheck className="h-4 w-4 text-ok" />Está al día: sin consultas, cobros ni seguimientos pendientes.</p> : (
          <ul className="mt-2 divide-y divide-line">
            {tasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3.5">
                <div className="min-w-0 flex-1 basis-64"><p className="text-sm font-medium">{t.title}</p><p className="mt-0.5 text-xs leading-relaxed text-mist">{t.why}</p></div>
                {!demo && <Link href={t.href} className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-gold hover:text-gold-soft">{t.cta}<ArrowRight className="h-3.5 w-3.5" /></Link>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <KpiRow className="lg:grid-cols-3">
        <Kpi label="Ingresos por ventas" value={shortCop(now.revenue)} hint={`${formatNumber(now.count)} ${now.count === 1 ? "venta cerrada" : "ventas cerradas"}`}><Delta now={now.revenue} before={before.revenue} /></Kpi>
        {admin
          ? <Kpi label="Utilidad operacional" value={shortCop(now.profit)} hint={now.withoutCost.length ? "Faltan costos por anotar" : now.revenue ? `${formatPct(now.profit / now.revenue)} de los ingresos` : "Ingresos menos costos y gastos"}><Delta now={now.profit} before={before.profit} /></Kpi>
          : <Kpi label="Venta promedio" value={shortCop(now.ticket)}><Delta now={now.ticket} before={before.ticket} /></Kpi>}
        <Kpi label="Visitas al sitio" value={formatNumber(web.now.sessions)} hint={`${formatNumber(web.now.inquiries)} ${web.now.inquiries === 1 ? "consulta recibida" : "consultas recibidas"}`}><Delta now={web.now.sessions} before={web.before.sessions} /></Kpi>
        <Kpi label="Por cobrar" value={shortCop(due.total)} hint={due.overdue.length ? `${due.overdue.length} con más de 30 días` : "Ventas reservadas"} />
        <Kpi label="En negociación" value={shortCop(pipe.value)} hint={`${pipe.count} ${pipe.count === 1 ? "cotización o reserva" : "cotizaciones y reservas"}`} />
        <Kpi label="Inventario a precio de venta" value={shortCop(stock.value)} hint={`${stock.available} disponibles${stock.withoutPrice ? ` · ${stock.withoutPrice} sin precio` : ""}`} />
      </KpiRow>

      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard
          title="Ingresos por mes y proyección" hint="Ventas pagadas y entregadas" className="lg:col-span-3"
          table={<DataTable head={["Mes", "Ingresos", "Proyección", "Rango probable"]} rows={data.map((d) => [d.full, d.a == null ? "—" : shortCop(d.a), d.est ? shortCop(d.est.value) : "—", d.est ? `${shortCop(d.est.lo)} a ${shortCop(d.est.hi)}` : "—"])} />}
        >
          <Columns data={data} names={["Ingresos"]} label="Ingresos por mes" />
          {fc.ready
            ? <Note>{MODELS[fc.model]} Aprendió de {fc.used} meses y al ponerlo a prueba se equivocó en promedio {formatPct(fc.error)}.</Note>
            : <Note>La proyección aparece con {m.FORECAST_MIN} meses completos de historia y ventas en al menos 4. Hoy hay {fc.months} {fc.months === 1 ? "mes" : "meses"} y {fc.active} con ventas.</Note>}
        </ChartCard>

        <ChartCard title="Cuánto puede entrar de los negocios abiertos" hint="Cotizadas y reservadas" className="lg:col-span-2">
          {!pipe.count ? <p className="text-sm leading-relaxed text-mist">No hay cotizaciones ni reservas abiertas. Regístrelas en Ventas para estimar cuánto puede entrar.</p> : (
            <>
              <p className="text-3xl font-semibold tracking-tight">{shortCop(pipe.expected)}</p>
              <p className="mt-1 mb-5 text-sm text-mist">En promedio; en 8 de cada 10 casos, entre {shortCop(pipe.p10)} y {shortCop(pipe.p90)}.</p>
              {pipe.count >= 4 && <Outcomes bins={pipe.bins} p10={pipe.p10} p90={pipe.p90} />}
              <Note>
                Simula 4.000 desenlaces con una probabilidad de cierre de {formatPct(pipe.p)}, {pipe.history ? `tomada de sus ${pipe.history} ventas cerradas o canceladas` : "un punto de partida neutro porque aún no hay historial"}. Marque como canceladas las que se caen para que acierte más.
              </Note>
            </>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard title="Cuánto tarda en venderse un bovino" hint="Parte del inventario que sigue sin vender según los días publicado" className="lg:col-span-3">
          {!ttl.ready ? (
            <NeedData have={ttl.events} need={m.SURVIVAL_MIN} unit="bovinos vendidos">Con cinco ventas de bovinos verá en cuántos días se vende la mitad y cuáles ya se están demorando.</NeedData>
          ) : (
            <>
              <p className="mb-4 text-sm text-mist">{ttl.median != null ? <>La mitad se vende en <b className="font-semibold text-ivory">{ttl.median} días</b>. </> : "Todavía no se vende la mitad. "}En el primer mes se vende {formatPct(1 - ttl.at(30))}.</p>
              <StepCurve curve={ttl.curve} end={ttl.end} median={ttl.median} />
              <Note>Curva de Kaplan-Meier con {ttl.n} bovinos; también cuenta los que siguen sin venderse, para no quedar demasiado optimista.</Note>
            </>
          )}
        </ChartCard>
        <ChartCard title="Ingresos por raza" hint="En el período elegido" className="lg:col-span-2">
          {breeds.length ? <Bars rows={breeds.slice(0, 7).map((x) => ({ label: x.breed, value: x.revenue, text: shortCop(x.revenue), aside: `${x.count} ${x.count === 1 ? "venta" : "ventas"}` }))} /> : <p className="text-sm text-mist">Sin ventas cerradas en este período.</p>}
        </ChartCard>
      </div>

      <section className="card p-5 md:p-6">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold">Últimas ventas</h2>{!demo && <Link href="/admin/ventas" className="text-xs text-mist hover:text-ivory">Ver todas</Link>}</div>
        {!last.length ? <p className="py-3 text-sm text-mist">Aún no hay ventas registradas.</p> : (
          <ul className="divide-y divide-line">
            {last.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">{demo ? <p className="truncate text-sm font-medium">{s.client}</p> : <Link href={`/admin/clientes/${s.clientId}`} className="block truncate text-sm font-medium hover:text-gold">{s.client}</Link>}<p className="truncate text-xs text-mist">{s.animal} · {formatDate(s.date)}</p></div>
                <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">{shortCop(m.total(s))}</p><Badge value={s.status} label={labels.saleStatus[s.status]} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
