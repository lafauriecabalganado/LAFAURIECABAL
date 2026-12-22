import Link from "next/link";
import { CheckCircle2, Undo2 } from "lucide-react";
import { payCommissionAction, revertCommissionAction } from "@/app/admin/actions";
import { Badge } from "@/components/admin/ui";
import { formatCop, formatDate, labels } from "@/lib/format";
import { commissionLabels, formatPct } from "@/lib/referral";
import type { CommissionRow } from "@/server/agents";

const tone: Record<string, string> = { proyectada: "cotizada", por_pagar: "reservada", pagada: "pagada", anulada: "cancelada" };

/** Lista de comisiones con acción de pago (solo administradores). */
export function CommissionList({ items, canPay, showAgent }: { items: CommissionRow[]; canPay: boolean; showAgent?: boolean }) {
  if (!items.length) return <p className="text-sm text-dim">Aún no hay comisiones.</p>;
  return (
    <div className="space-y-2">
      {items.map((c) => (
        <div key={c.id} className="rounded-2xl border border-line bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                {showAgent && <><Link href={`/admin/comisionistas/${c.agent.id}`} className="font-medium text-gold hover:underline">{c.agent.fullName}</Link> · </>}
                <Link href={`/admin/clientes/${c.client.id}`} className="font-medium hover:text-gold">{c.client.fullName}</Link>
              </p>
              <p className="mt-0.5 text-xs text-mist">
                {c.animal.name}{c.sale.quantity > 1 ? ` × ${c.sale.quantity}` : ""} · {labels.productType[c.animal.productType]} · venta {labels.saleStatus[c.sale.status].toLowerCase()} el {formatDate(c.sale.saleDate)}
              </p>
              <p className="mt-0.5 text-xs text-dim">
                {formatPct(c.rateBps)} de {formatCop(c.baseCop)}
                {c.status === "pagada" && c.paidAt ? ` · pagada el ${formatDate(c.paidAt)}${c.paymentRef ? ` · ref. ${c.paymentRef}` : ""}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="font-display text-xl tabular-nums text-gold">{formatCop(c.amountCop)}</p>
              <Badge value={tone[c.status]} label={commissionLabels[c.status]} />
            </div>
          </div>
          {canPay && c.status === "por_pagar" && (
            <form action={payCommissionAction} className="mt-3 flex flex-col gap-2 border-t border-line pt-3 sm:flex-row">
              <input type="hidden" name="id" value={c.id} />
              <input name="paymentRef" className="field !min-h-9 !py-1 text-sm sm:flex-1" placeholder={`Referencia del pago${c.agent.payoutInfo ? ` (${c.agent.payoutInfo})` : ""}`} maxLength={120} />
              <button className="btn btn-gold btn-sm"><CheckCircle2 className="h-4 w-4" /> Marcar pagada</button>
            </form>
          )}
          {canPay && c.status === "pagada" && (
            <form action={revertCommissionAction} className="mt-2 flex justify-end">
              <input type="hidden" name="id" value={c.id} />
              <button className="inline-flex items-center gap-1 text-xs text-dim hover:text-ivory"><Undo2 className="h-3 w-3" /> Deshacer pago</button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
