import { formatCop } from "@/lib/format";
import { bpsText, reteLabels, type SaleMath } from "@/lib/tax";

function Row({ label, value, minus, hint }: { label: string; value: number; minus?: boolean; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="text-mist">{label}{hint && <span className="block text-xs text-dim">{hint}</span>}</dt>
      <dd className="shrink-0 tabular-nums">{minus && value > 0 ? "−" : ""}{formatCop(value)}</dd>
    </div>
  );
}

/** De los productos a lo que entra al bolsillo, paso a paso. */
export function SaleTotals({ m }: { m: SaleMath }) {
  return (
    <dl>
      <Row label="Productos" value={m.gross} />
      {m.discount > 0 && <Row label="Descuento" value={m.discount} minus />}
      <Row label="IVA" value={m.iva} hint={m.iva ? undefined : "Sin IVA por cobrar"} />
      {m.freight > 0 && <Row label="Flete" value={m.freight} />}
      <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-3 text-sm font-semibold"><dt>Total de la factura</dt><dd className="tabular-nums">{formatCop(m.total)}</dd></div>
      {m.withheld > 0 && (
        <div className="mt-2">
          {m.rete.filter((g) => g.amount > 0).map((g) => <Row key={g.key} label={reteLabels[g.key]} hint={`${bpsText(g.bps)} de ${formatCop(g.base)}`} value={g.amount} minus />)}
          {m.reteIva > 0 && <Row label="ReteIVA" value={m.reteIva} minus />}
          {m.reteIca > 0 && <Row label="ReteICA" value={m.reteIca} minus />}
        </div>
      )}
      <div className="mt-3 flex items-baseline justify-between gap-4 rounded-2xl bg-gold/10 px-4 py-3.5"><dt className="text-sm text-mist">Usted recibe</dt><dd className="font-display text-2xl text-gold tabular-nums">{formatCop(m.net)}</dd></div>
    </dl>
  );
}
