import clsx from "clsx";
import Link from "next/link";
import { ChartCard, DataTable } from "@/components/analytics/card";
import { monthLabel, PERIODS, type PeriodKey, type Range } from "@/lib/bi/dates";
import * as m from "@/lib/bi/model";
import { expenseCategories } from "@/lib/expenses";
import { formatCop, formatPct, shortCop } from "@/lib/format";
import { Columns } from "../charts";
import { Bars, Delta, Kpi, KpiRow, Note } from "../parts";

export function Finance({ b, r, period, demo }: { b: m.Business; r: Range; period: PeriodKey; demo: boolean }) {
  const now = m.statement(b, r.from, r.to);
  const before = m.statement(b, r.prevFrom, r.prevTo);
  const months = m.monthly(b, 12);
  const due = m.receivables(b);
  const stock = m.inventory(b);
  const even = m.breakEven(b);
  const breeds = m.byBreed(b, r.from, r.to);
  const share = (v: number) => (now.revenue ? formatPct(v / now.revenue, 1) : "—");
  const prevCat = (c: string) => before.byCategory.find((x) => x.category === c)?.amount ?? 0;
  type Line = { label: string; v: number; p: number; kind?: "total" | "sub"; good?: "down" };
  const lines: Line[] = [
    { label: "Ingresos por ventas", v: now.revenue, p: before.revenue, kind: "total" },
    { label: "Costo de lo vendido", v: -now.cost, p: -before.cost, good: "down" },
    { label: "Utilidad bruta", v: now.gross, p: before.gross, kind: "total" },
    { label: "Comisiones", v: -now.commissions, p: -before.commissions, good: "down" },
    { label: "Gastos de operación", v: -now.spent, p: -before.spent, good: "down" },
    ...now.byCategory.map((c): Line => ({ label: expenseCategories[c.category], v: -c.amount, p: -prevCat(c.category), kind: "sub", good: "down" })),
    { label: "Utilidad operacional", v: now.profit, p: before.profit, kind: "total" },
  ];
  const money = (v: number) => (v < 0 ? `(${formatCop(-v)})` : formatCop(v || 0));

  return (
    <div className="grid grid-cols-1 gap-4">
      {(now.withoutCost.length > 0 || !b.expenses.length) && !demo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/30 bg-warn/[0.07] px-4 py-3 text-sm">
          <p className="min-w-0 flex-1 basis-72 leading-relaxed">{now.withoutCost.length > 0 ? `${now.withoutCost.length === 1 ? "A 1 venta le" : `A ${now.withoutCost.length} ventas les`} falta el costo: la utilidad real es menor que la que ve aquí.` : "Aún no ha anotado gastos. Con ellos y el costo de cada bovino verá su utilidad real."}</p>
          <Link href="/admin/gastos" className="btn btn-gold btn-sm">Anotar gastos y costos</Link>
        </div>
      )}
      <KpiRow className="lg:grid-cols-4">
        <Kpi label="Ingresos" value={shortCop(now.revenue)}><Delta now={now.revenue} before={before.revenue} /></Kpi>
        <Kpi label="Utilidad bruta" value={shortCop(now.gross)} hint={now.revenue ? `Margen de ${share(now.gross)}` : "Ingresos menos costo"}><Delta now={now.gross} before={before.gross} /></Kpi>
        <Kpi label="Gastos de operación" value={shortCop(now.spent)} hint={now.revenue ? `${share(now.spent)} de los ingresos` : undefined}><Delta now={now.spent} before={before.spent} good="down" /></Kpi>
        <Kpi label="Utilidad operacional" value={shortCop(now.profit)} hint={now.revenue ? `Margen de ${share(now.profit)}` : "Después de gastos"}><Delta now={now.profit} before={before.profit} /></Kpi>
      </KpiRow>

      <ChartCard title="Ingresos y egresos por mes" hint="Egresos: costo de lo vendido, comisiones y gastos" table={<DataTable head={["Mes", "Ingresos", "Egresos", "Resultado"]} rows={months.map((x) => [monthLabel(x.month, true), formatCop(x.income), formatCop(x.outgo), money(x.income - x.outgo)])} />}>
        <Columns data={months.map((x) => ({ label: monthLabel(x.month), full: monthLabel(x.month, true), a: x.income, b: x.outgo }))} names={["Ingresos", "Egresos"]} label="Ingresos y egresos por mes" />
      </ChartCard>

      <ChartCard title="Estado de resultados" hint={`${PERIODS[period].label}, comparado con ${PERIODS[period].versus}`}>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-mist"><tr><th scope="col" className="pb-3 font-medium">Concepto</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Valor</th><th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">% de ingresos</th><th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Cambio</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label} className={clsx("border-t", l.kind === "total" ? "border-white/20 font-semibold" : l.kind === "sub" ? "border-transparent text-xs text-mist" : "border-line")}>
                <td className={clsx("py-2.5", l.kind === "sub" && "!py-1.5 pl-4")}>{l.label}</td>
                <td className={clsx("py-2.5 pl-3 text-right whitespace-nowrap tabular-nums", l.kind === "total" && l.v < 0 && "text-bad")}>{money(l.v)}</td>
                <td className="hidden py-2.5 pl-3 text-right font-normal text-mist tabular-nums sm:table-cell">{share(Math.abs(l.v))}</td>
                <td className="hidden py-2.5 pl-3 text-right sm:table-cell"><Delta now={l.good ? -l.v : l.v} before={l.good ? -l.p : l.p} good={l.good} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Note>Informe para tomar decisiones. No incluye IVA, retenciones ni impuesto de renta, y no reemplaza los estados financieros de su contador.</Note>
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Punto de equilibrio" hint="Lo que debe vender al mes para no perder">
          {even ? (
            <>
              <p className="text-3xl font-semibold tracking-tight">{shortCop(even.needed)}</p>
              <p className="mt-1 mb-6 text-sm text-mist">Vende en promedio {shortCop(even.average)} al mes: {even.average >= even.needed ? <b className="font-semibold text-ok">{formatPct(even.average / even.needed - 1)} por encima</b> : <b className="font-semibold text-bad">{formatPct(1 - even.average / even.needed)} por debajo</b>}.</p>
              <Bars rows={[{ label: "Venta mensual promedio", value: even.average, text: shortCop(even.average) }, { label: "Venta mensual necesaria", value: even.needed, text: shortCop(even.needed) }]} />
              <Note>Gastos de {shortCop(even.fixed)} al mes ÷ {formatPct(even.ratio)} que le queda de cada venta después de costo y comisión. Usa los últimos 12 meses.</Note>
            </>
          ) : <p className="text-sm leading-relaxed text-mist">Se calcula con tres ventas o más en los últimos 12 meses, todas con costo, y un mes completo de gastos anotados.</p>}
        </ChartCard>
        <ChartCard title="Cartera por cobrar" hint="Ventas reservadas, según los días que llevan">
          {due.total ? (
            <>
              <p className="mb-6 text-3xl font-semibold tracking-tight">{shortCop(due.total)}</p>
              <Bars rows={due.bands.map((x) => ({ label: x.label, value: x.value, text: shortCop(x.value), aside: formatPct(x.value / due.total) }))} />
            </>
          ) : <p className="text-sm text-mist">No hay ventas reservadas pendientes de pago.</p>}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard title="Rentabilidad por raza" hint="Lo que queda después de costo y comisión" className="lg:col-span-3">
          {!breeds.length ? <p className="text-sm text-mist">Sin ventas cerradas en este período.</p> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-mist"><tr><th scope="col" className="pb-3 font-medium">Raza</th><th scope="col" className="hidden pb-3 pl-3 text-right font-medium sm:table-cell">Ventas</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Ingresos</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Ganancia</th><th scope="col" className="pb-3 pl-3 text-right font-medium">Margen</th></tr></thead>
              <tbody className="divide-y divide-line">
                {breeds.map((x) => (
                  <tr key={x.breed}>
                    <td className="py-3">{x.breed}</td><td className="hidden py-3 pl-3 text-right text-mist tabular-nums sm:table-cell">{x.count}</td><td className="py-3 pl-3 text-right whitespace-nowrap tabular-nums">{shortCop(x.revenue)}</td>
                    {x.missing ? <td colSpan={2} className="py-3 pl-3 text-right text-xs text-mist">Falta costo</td> : <><td className="py-3 pl-3 text-right whitespace-nowrap tabular-nums">{shortCop(x.revenue - x.cost)}</td><td className="py-3 pl-3 text-right tabular-nums">{formatPct(x.revenue ? (x.revenue - x.cost) / x.revenue : 0)}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartCard>
        <ChartCard title="Capital en inventario" hint={`${stock.count} bovinos y productos sin entregar`} className="lg:col-span-2">
          <Bars rows={[{ label: "Lo invertido", value: stock.cost, text: shortCop(stock.cost) }, { label: "A precio de venta", value: stock.value, text: shortCop(stock.value) }]} />
          {(stock.withoutCost > 0 || stock.withoutPrice > 0) && <Note>{[stock.withoutCost && `${stock.withoutCost} sin costo`, stock.withoutPrice && `${stock.withoutPrice} sin precio`].filter(Boolean).join(" y ")}: el total real es mayor.</Note>}
        </ChartCard>
      </div>
    </div>
  );
}
