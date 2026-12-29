import Link from "next/link";
import { ChartCard } from "@/components/analytics/card";
import * as m from "@/lib/bi/model";
import { formatDate, formatNumber, formatPct, labels, shortCop } from "@/lib/format";
import { Bars, Kpi, KpiRow, NeedData, Note } from "../parts";

export function Clients({ b, demo }: { b: m.Business; demo: boolean }) {
  const c = m.clientAnalysis(b);
  const n = c.buyers.length;
  const source = (s: string) => labels.clientSource[s as keyof typeof labels.clientSource] ?? s;
  return (
    <div className="grid grid-cols-1 gap-4">
      <KpiRow className="lg:grid-cols-4">
        <Kpi label="Clientes registrados" value={formatNumber(c.total)} hint={`${n} ${n === 1 ? "ha comprado" : "han comprado"}`} />
        <Kpi label="Registrados que compran" value={c.total ? formatPct(c.conversion.p) : "—"} hint={c.total ? `Probable entre ${formatPct(c.conversion.lo)} y ${formatPct(c.conversion.hi)}` : undefined} />
        <Kpi label="Clientes que repiten" value={n ? formatPct(c.repeat / n) : "—"} hint={`${c.repeat} de ${n} compradores`} />
        <Kpi label="Compra promedio" value={shortCop(c.ticket)} hint={c.expected != null ? `Esperado en 12 meses: ${shortCop(c.expected)}` : undefined} />
      </KpiRow>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Tipos de cliente" hint="Según qué tan reciente, frecuente y grande es su compra">
          {!c.scored ? <NeedData have={n} need={m.RFM_MIN} unit="clientes con compras">Con cinco compradores el CRM los clasifica: quiénes son sus mejores clientes, a quién está perdiendo y quién necesita una segunda venta.</NeedData> : (
            <>
              <Bars rows={c.segments.filter((s) => s.count).map((s) => ({ label: m.SEGMENTS[s.key].label, hint: m.SEGMENTS[s.key].help, value: s.count, text: `${s.count}`, aside: shortCop(s.value) }))} />
              <Note>Modelo RFM: puntúa de 1 a 5 cada cliente frente a los demás.</Note>
            </>
          )}
        </ChartCard>
        <ChartCard title="De dónde salen los que compran" hint="Parte de los clientes de cada origen que terminó comprando">
          {!c.sources.length ? <p className="text-sm text-mist">Aún no hay clientes registrados.</p> : (
            <>
              <Bars max={1} rows={c.sources.map((s) => ({ label: source(s.source), hint: `${s.buyers} de ${s.clients} · ${shortCop(s.value)} en ventas`, value: s.p, lo: s.lo, hi: s.hi, text: formatPct(s.p) }))} />
              <Note>La línea clara es el rango probable (95 %). Si es ancha, todavía hay pocos clientes de ese origen para sacar conclusiones.</Note>
            </>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Quién puede volver a comprar" hint={c.canPredict ? "Ordenados por lo que se espera que compren en los próximos 12 meses" : "Ordenados por lo que han comprado"}>
        {!n ? <p className="text-sm leading-relaxed text-mist">Cuando cierre su primera venta, aquí verá a cada comprador con su historial y la probabilidad de que vuelva.</p> : (
          <>
            {!c.canPredict && <div className="mb-6"><NeedData have={n} need={m.REPURCHASE_MIN.clients} unit="compradores, con al menos 3 que hayan repetido">La probabilidad de recompra aparece cuando haya historia suficiente para aprender de ella.</NeedData></div>}
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-mist">
                <tr>
                  <th scope="col" className="pb-3 font-medium">Cliente</th><th scope="col" className="hidden pb-3 pl-3 font-medium md:table-cell">Última compra</th>
                  <th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Compras</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Total</th>
                  {c.canPredict && <><th scope="col" className="pb-3 pl-3 text-right font-medium">Vuelve</th><th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Esperado</th></>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {c.buyers.slice(0, 15).map((x) => (
                  <tr key={x.id}>
                    <td className="max-w-40 py-3 pr-2 md:max-w-64">{demo ? <span className="block truncate font-medium">{x.name}</span> : <Link href={`/admin/clientes/${x.id}`} className="block truncate font-medium hover:text-gold">{x.name}</Link>}<span className="block truncate text-xs text-mist">{[x.segment && m.SEGMENTS[x.segment].label, x.place].filter(Boolean).join(" · ")}</span></td>
                    <td className="hidden py-3 pl-3 text-mist md:table-cell">{formatDate(x.last)}</td><td className="hidden py-3 pl-3 text-right tabular-nums sm:table-cell">{x.purchases}</td><td className="py-3 pl-3 text-right whitespace-nowrap tabular-nums">{shortCop(x.value)}</td>
                    {c.canPredict && <><td className="py-3 pl-3 text-right tabular-nums">{formatPct(x.prob!)}</td><td className="hidden py-3 pl-3 text-right whitespace-nowrap tabular-nums sm:table-cell">{shortCop(x.next!)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
            {n >= 3 && <p className="mt-5 text-sm leading-relaxed text-mist"><b className="font-semibold text-ivory">{c.concentration.n80} de sus {n} compradores</b> suman el 80 % de las ventas. El mayor representa {formatPct(c.concentration.top)}{c.concentration.top > 0.3 ? ": depende mucho de un solo cliente." : "."}</p>}
            {c.canPredict && <Note>«Vuelve» es la probabilidad de otra compra en 12 meses. El modelo Gamma-Poisson combina el ritmo de cada cliente con el de todo el grupo.</Note>}
          </>
        )}
      </ChartCard>
    </div>
  );
}
