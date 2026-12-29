import Link from "next/link";
import { Handshake, MousePointerClick, Plus, Users, Wallet } from "lucide-react";
import { CommissionList } from "@/components/agents/commission-list";
import { deleteAgentAction } from "@/app/admin/actions";
import { RowActions } from "@/components/admin/crud";
import { Empty, PageHeader, Stat } from "@/components/admin/ui";
import { formatCop, formatNumber } from "@/lib/format";
import { formatPct } from "@/lib/referral";
import { commissionTotals, listAgents, listCommissions } from "@/server/agents";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Comisionistas" };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function Comisionistas() {
  const user = await requireUser("vendedor");
  const [agents, totals, due] = await Promise.all([listAgents(), commissionTotals(), listCommissions({ status: "por_pagar" })]);
  const isAdmin = hasRole(user, "admin");
  const clicks30 = agents.reduce((s, a) => s + a.metrics.clicks30, 0);
  const referredSales = agents.reduce((s, a) => s + a.metrics.salesValue, 0);

  return (
    <>
      <PageHeader
        title="Comisionistas"
        subtitle="Personas que venden con su propio link y ganan comisión por cada venta."
        action={isAdmin && <Link href="/admin/comisionistas/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo comisionista</Link>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Por pagar" value={formatCop(totals.por_pagar.amount)} hint={`${plural(totals.por_pagar.n, "comisión", "comisiones")} de ventas cerradas`} icon={Wallet} />
        <Stat label="Pagado" value={formatCop(totals.pagada.amount)} hint={plural(totals.pagada.n, "comisión", "comisiones")} icon={Handshake} />
        <Stat label="Ventas referidas" value={formatCop(referredSales)} hint={`Proyectado: ${formatCop(totals.proyectada.amount)} en comisiones`} icon={Users} />
        <Stat label="Visitas por links" value={formatNumber(clicks30)} hint="Últimos 30 días" icon={MousePointerClick} />
      </div>

      {due.length > 0 && (
        <section className="card mb-6 border-gold/25 p-5 md:p-6">
          <h2 className="eyebrow mb-1">Comisiones por pagar</h2>
          <p className="mb-4 text-xs text-dim">Ventas pagadas o entregadas. Al pagarle al comisionista, márquela con la referencia de la transferencia.</p>
          <CommissionList items={due} canPay={isAdmin} showAgent />
        </section>
      )}

      {!agents.length ? (
        <Empty
          title="Sin comisionistas"
          text="Cree un comisionista para generarle su link. Cada visita, consulta y venta que llegue por ese link queda a su nombre."
          action={isAdmin && <Link href="/admin/comisionistas/nuevo" className="btn btn-gold"><Plus className="h-4 w-4" /> Crear el primero</Link>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((a) => (
            <article key={a.id} className="card p-5 transition-colors hover:border-gold/30">
            <Link href={`/admin/comisionistas/${a.id}`} className="group block">
              <div className="flex items-start gap-3">
                <span className="gold-squircle grid h-12 w-12 shrink-0 place-items-center rounded-[15px] font-display text-lg">
                  {a.fullName.split(" ").slice(0, 2).map((w) => w[0]).join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium group-hover:text-gold">{a.fullName}</p>
                  <p className="truncate font-mono text-xs text-dim">/r/{a.code}</p>
                </div>
                <span className={`chip !border-0 ${a.active ? "bg-ok/15 text-ok" : "bg-white/10 text-dim"}`}>{a.active ? formatPct(a.commissionBps) : "Inactivo"}</span>
              </div>
              <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  ["Visitas", a.metrics.clicks],
                  ["Consultas", a.metrics.inquiries],
                  ["Clientes", a.metrics.clients],
                  ["Ventas", a.metrics.sales],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-xl bg-white/[0.03] py-2">
                    <dd className="font-display text-lg tabular-nums">{v}</dd>
                    <dt className="text-[0.6rem] text-dim">{k}</dt>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex justify-between border-t border-line pt-3 text-xs">
                <span className="text-mist">Por pagar <b className="text-gold tabular-nums">{formatCop(a.metrics.commissions.por_pagar)}</b></span>
                <span className="text-dim">Pagado {formatCop(a.metrics.commissions.pagada)}</span>
              </div>
            </Link>
            <RowActions
              className="mt-4"
              name={a.fullName}
              view={`/admin/comisionistas/${a.id}`}
              edit={isAdmin ? `/admin/comisionistas/${a.id}/editar` : undefined}
              remove={isAdmin ? { action: deleteAgentAction, id: a.id, detail: "Su link deja de funcionar. Las ventas y los clientes que trajo se conservan, sin su nombre. No se puede deshacer." } : undefined}
            />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
