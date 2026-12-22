import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { updateSaleStatusAction } from "@/app/admin/actions";
import { formatCop, formatDate, labels } from "@/lib/format";
import { listSales } from "@/server/services";
import { commissionLabels } from "@/lib/referral";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Ventas" };
const statuses = Object.keys(labels.saleStatus) as (keyof typeof labels.saleStatus)[];

export default async function Ventas({ searchParams }: PageProps<"/admin/ventas">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.estado === "string" && (statuses as string[]).includes(sp.estado) ? sp.estado : undefined;
  const r = await listSales({ status, limit: 100 });
  const canEdit = hasRole(user, "vendedor");
  return (
    <>
      <PageHeader
        title="Ventas"
        subtitle={`${r.total} operaciones`}
        action={canEdit && <Link href="/admin/ventas/nueva" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nueva venta</Link>}
      />
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {[undefined, ...statuses].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/ventas?estado=${s}` : "/admin/ventas"} className={`chip !px-4 !py-2 ${status === s ? "!bg-gold !text-ink" : ""}`}>
            {s ? labels.saleStatus[s] : "Todas"}
          </Link>
        ))}
      </div>
      {!r.items.length ? (
        <Empty title="Sin ventas" text="Registre una cotización o venta." />
      ) : (
        <div className="space-y-2">
          {r.items.map((v) => (
            <div key={v.id} className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/clientes/${v.client.id}`} className="font-medium hover:text-gold">{v.client.fullName}</Link>
                <p className="text-xs text-mist">
                  {v.animal.name}{v.quantity > 1 ? ` × ${v.quantity}` : ""} · {labels.productType[v.animal.productType]} · {formatDate(v.saleDate)}
                  {v.paymentMethod ? ` · ${v.paymentMethod}` : ""}
                </p>
                {v.agent?.id && v.commission?.id && (
                  <Link href={`/admin/comisionistas/${v.agent.id}`} className="mt-1 inline-flex items-center gap-1 text-xs text-gold hover:underline">
                    Comisión {v.agent.fullName.split(" ")[0]}: {formatCop(v.commission.amountCop)} · {commissionLabels[v.commission.status!]}
                  </Link>
                )}
              </div>
              <span className="font-semibold tabular-nums">{formatCop(v.priceCop * v.quantity)}</span>
              {canEdit ? (
                <form action={updateSaleStatusAction} className="flex gap-2">
                  <input type="hidden" name="id" value={v.id} />
                  <select name="status" defaultValue={v.status} className="field !min-h-9 !w-36 !py-1 text-sm" aria-label="Estado">
                    {statuses.map((s) => <option key={s} value={s}>{labels.saleStatus[s]}</option>)}
                  </select>
                  <button className="btn btn-ghost btn-sm">OK</button>
                </form>
              ) : (
                <Badge value={v.status} label={labels.saleStatus[v.status]} />
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
