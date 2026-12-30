import Link from "next/link";
import clsx from "clsx";
import { ChevronRight, Download, Plus, Search, X } from "lucide-react";
import { Pager } from "@/components/admin/pager";
import { Badge, Empty, PageHeader, Stat } from "@/components/admin/ui";
import { formatCop, formatDate, labels, shortCop } from "@/lib/format";
import { itemsLabel, saleNumber } from "@/lib/sale-docs";
import { readSaleFilters, saleParams, saleQuery, saleViews } from "@/lib/sale-filters";
import { listSales, salesSummary } from "@/server/sales";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Ventas" };
const statuses = Object.keys(labels.saleStatus) as (keyof typeof labels.saleStatus)[];
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

export default async function Ventas({ searchParams }: PageProps<"/admin/ventas">) {
  const user = await requireUser();
  const sp = await searchParams;
  const f = readSaleFilters(sp);
  const [r, k] = await Promise.all([listSales({ ...f, limit: 30, page: Math.max(1, Math.trunc(Number(sp.pagina)) || 1) }), salesSummary()]);
  const canEdit = hasRole(user, "vendedor");
  const href = (over: Partial<typeof f>) => { const q = saleQuery({ ...f, ...over }); return q ? `/admin/ventas?${q}` : "/admin/ventas"; };
  const filtered = !!(f.q || f.from || f.to || f.status || f.view);
  const none = !filtered && !r.total;
  const quotes = f.status === "cotizada";
  const debts = f.view === "saldo" || f.view === "vencidas";
  return (
    <>
      <PageHeader
        title={quotes ? "Cotizaciones" : debts ? "Por cobrar" : "Ventas"}
        subtitle={quotes ? "Lo que ha ofrecido y todavía no se cierra." : debts ? "Ventas con saldo pendiente." : "Cotizaciones, pagos, impuestos y documentos."}
        action={
          <div className="flex gap-2">
            {canEdit && !none && !quotes && <a href={`/admin/ventas/exportar?${saleQuery(f)}`} className="btn btn-ghost btn-sm"><Download className="h-4 w-4" /> Para el contador</a>}
            {canEdit && <Link href="/admin/ventas/nueva" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> {quotes ? "Nueva cotización" : "Nueva venta"}</Link>}
          </div>
        }
      />
      {none ? (
        <Empty title="Registre su primera venta" text="Empiece con una cotización. El CRM calcula IVA y retenciones, lleva los pagos y le dice qué documentos del ICA y de la DIAN hacen falta." action={canEdit && <Link href="/admin/ventas/nueva" className="btn btn-gold">Nueva venta</Link>} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Vendido este mes" value={shortCop(k.month)} hint={`${many(k.monthN, "venta cerrada", "ventas cerradas")}, sin IVA`} />
            <Stat label="Por cobrar" value={shortCop(k.due)} hint={k.lateN ? `${shortCop(k.late)} con pago vencido` : many(k.dueN, "venta con saldo", "ventas con saldo")} href="/admin/ventas?ver=saldo" />
            <Stat label="Faltan documentos" value={k.documents} hint={k.documents === 1 ? "venta por completar" : "ventas por completar"} href="/admin/ventas?ver=documentos" />
            <Stat label="Cotizaciones abiertas" value={shortCop(k.quotes)} hint={many(k.quotesN, "cotización", "cotizaciones")} href="/admin/ventas?estado=cotizada" />
          </div>
          <form action="/admin/ventas" className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-[1fr_160px_160px_auto]">
            {f.status && <input type="hidden" name="estado" value={f.status} />}
            {f.view && <input type="hidden" name="ver" value={f.view} />}
            <label className="relative col-span-2 md:col-span-1"><span className="sr-only">Buscar</span><Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" /><input name="q" type="search" defaultValue={f.q} placeholder="Cliente, animal, registro, factura…" className="field !pl-11" /></label>
            <label><span className="sr-only">Desde</span><input type="date" name="desde" defaultValue={f.from} title="Desde" className="field" /></label>
            <label><span className="sr-only">Hasta</span><input type="date" name="hasta" defaultValue={f.to} title="Hasta" className="field" /></label>
            <button className="btn btn-ghost col-span-2 md:col-span-1">Buscar</button>
          </form>
          <nav aria-label="Filtrar ventas" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            {[undefined, ...statuses].map((s) => <Chip key={s ?? "todas"} on={!f.view && f.status === s} href={href({ status: s, view: undefined })}>{s ? labels.saleStatus[s] : "Todas"}</Chip>)}
            {(Object.keys(saleViews) as (keyof typeof saleViews)[]).map((v) => <Chip key={v} on={f.view === v} href={href({ view: v, status: undefined })}>{saleViews[v]}</Chip>)}
            {filtered && <Link href="/admin/ventas" className="inline-flex min-h-11 shrink-0 items-center gap-1 px-2 text-xs text-mist hover:text-ivory"><X className="h-3.5 w-3.5" /> Quitar filtros</Link>}
          </nav>
          {!r.items.length ? <Empty title="Nada por aquí" text="Ninguna venta coincide con estos filtros." /> : (
            <ul className="space-y-2">
              {r.items.map((v) => (
                <li key={v.id}>
                  <Link href={`/admin/ventas/${v.id}`} className="card group flex items-center gap-4 p-4 transition-colors hover:border-gold/25">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><span className="truncate font-medium">{v.client.fullName}</span><Badge value={v.status} label={labels.saleStatus[v.status]} /></p>
                      <p className="mt-1 truncate text-xs text-mist">{itemsLabel(v.items)}</p>
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-dim">
                        <span className="whitespace-nowrap">{saleNumber(v.number)} · {formatDate(v.saleDate)}</span>
                        {v.overdue ? <span className="text-bad">Pago vencido</span> : v.expired && <span className="text-warn">Cotización vencida</span>}
                        {v.missing.length > 0 && <span className="text-warn">{many(v.missing.length, "documento pendiente", "documentos pendientes")}</span>}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums">{formatCop(v.totalCop)}</p>
                      {v.status !== "cotizada" && v.balance > 0 && <p className="mt-0.5 text-xs text-mist tabular-nums">Saldo {formatCop(v.balance)}</p>}
                    </div>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-dim transition-colors group-hover:text-gold md:block" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pager path="/admin/ventas" params={saleParams(f)} page={r.page} limit={r.limit} total={r.total} />
        </>
      )}
    </>
  );
}
function Chip({ on, href, children }: { on: boolean; href: string; children: React.ReactNode }) {
  return <Link href={href} aria-current={on ? "true" : undefined} className={clsx("chip !min-h-11 shrink-0 !px-4 md:!min-h-9", on && "!bg-gold !text-ink")}>{children}</Link>;
}
