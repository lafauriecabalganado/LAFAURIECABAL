import Link from "next/link";
import { Beef, Inbox, Receipt, TrendingUp, Users, Plus, Eye, Handshake, ChevronRight } from "lucide-react";
import { commissionTotals } from "@/server/agents";
import { PageHeader, Stat, Badge, Section } from "@/components/admin/ui";
import { formatCop, formatDate, labels } from "@/lib/format";
import { analyticsSummary, dashboardStats, listInquiries, listSales } from "@/server/services";
import { requireUser, hasRole } from "@/server/session";

export const metadata = { title: "Tablero" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser();
  const denied = (await searchParams).denegado;
  const [s, sales, inquiries, an, comm] = await Promise.all([
    dashboardStats(),
    listSales({ limit: 6 }),
    listInquiries("nueva"),
    analyticsSummary(30),
    commissionTotals(),
  ]);
  const hour = Number(new Intl.DateTimeFormat("es-CO", { hour: "numeric", hourCycle: "h23", timeZone: "America/Bogota" }).format(new Date()));
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <>
      {denied && <p className="mb-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">No tiene permisos para esa sección.</p>}
      <PageHeader
        title={`${greet}, ${user.name.split(" ")[0]}`}
        subtitle="Resumen comercial y genético en tiempo real."
        action={
          hasRole(user, "vendedor") && (
            <div className="flex gap-2">
              <Link href="/admin/ventas/nueva" className="btn btn-ghost btn-sm"><Receipt className="h-4 w-4" /> Venta</Link>
              <Link href="/admin/bovinos/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Bovino</Link>
            </div>
          )
        }
      />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Inventario disponible" value={s.inventory.disponibles} hint={`${s.inventory.total} registrados · ${s.inventory.reservados} reservados`} icon={Beef} href="/admin/bovinos" />
        <Stat label="Clientes" value={s.clients.total} hint={`${s.clients.activos} activos · ${s.clients.prospectos} prospectos`} icon={Users} href="/admin/clientes" />
        <Stat label="Ventas del mes" value={formatCop(s.salesMonth.value)} hint={`${s.salesMonth.count} cerradas`} icon={TrendingUp} href="/admin/ventas" />
        <Stat label="En negociación" value={formatCop(s.pipelineValue)} hint="Cotizadas + reservadas" icon={Receipt} href="/admin/ventas" />
      </div>
      {comm.por_pagar.n > 0 && hasRole(user, "vendedor") && (
        <Link href="/admin/comisionistas" className="card mt-3 flex items-center gap-3 border-gold/25 p-4 transition-colors hover:border-gold/50">
          <span className="gold-squircle grid h-10 w-10 shrink-0 place-items-center rounded-[13px]"><Handshake className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="text-gold tabular-nums">{formatCop(comm.por_pagar.amount)}</b> en comisiones por pagar
            <span className="block text-xs text-dim">{comm.por_pagar.n} {comm.por_pagar.n === 1 ? "venta cerrada" : "ventas cerradas"} por comisionistas</span>
          </span>
          <ChevronRight className="h-4 w-4 text-dim" />
        </Link>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Últimas ventas">
          {sales.items.length ? (
            <ul className="divide-y divide-line">
              {sales.items.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/admin/clientes/${v.client.id}`} className="block truncate font-medium hover:text-gold">{v.client.fullName}</Link>
                    <p className="truncate text-xs text-mist">{v.animal.name} · {formatDate(v.saleDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{formatCop(v.priceCop * v.quantity)}</p>
                    <Badge value={v.status} label={labels.saleStatus[v.status]} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mist">Aún no hay ventas registradas.</p>
          )}
        </Section>

        <Section title={`Consultas nuevas (${inquiries.length})`}>
          {inquiries.length ? (
            <ul className="space-y-3">
              {inquiries.slice(0, 5).map((q) => (
                <li key={q.id} className="rounded-2xl bg-white/[0.03] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{q.name}</p>
                    <span className="text-[0.65rem] text-dim">{formatDate(q.createdAt)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-mist">{q.animal ? `${q.animal.name}: ` : ""}{q.message}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mist">Sin consultas pendientes. 🎯</p>
          )}
          <Link href="/admin/consultas" className="btn btn-ghost btn-sm mt-4 w-full"><Inbox className="h-4 w-4" /> Gestionar consultas</Link>
        </Section>
      </div>

      <Section title="Lo más visto en la web (30 días)" className="mt-4">
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <p className="font-display text-3xl tabular-nums">{an.totals.visitors}</p>
            <p className="text-xs text-mist">visitantes · {an.totals.views} páginas vistas</p>
          </div>
          <div className="md:col-span-2">
            {an.topAnimals.length ? (
              <ul className="space-y-2">
                {an.topAnimals.slice(0, 5).map((a) => (
                  <li key={a.id} className="flex items-center justify-between text-sm">
                    <Link href={`/catalogo/${a.slug}`} target="_blank" className="truncate hover:text-gold">{a.name}</Link>
                    <span className="flex items-center gap-1 text-mist"><Eye className="h-3.5 w-3.5" /> {a.views}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-mist">Aún no hay datos (solo se cuentan visitantes que aceptan cookies analíticas).</p>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
