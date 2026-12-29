"use client";
import { useActionState, useState } from "react";
import { saveSaleAction, type FormState } from "@/app/admin/actions";
import { Field } from "./ui";
import { keepValues, Submit } from "./submit";
import { formatCop, labels, todayBogota } from "@/lib/format";

type Opt = { id: string; label: string; price?: number | null; units?: number | null; agentId?: string | null };
type SaleDraft = { id: string; clientId: string; animalId: string; quantity: number; priceCop: number; status: string; saleDate: string; paymentMethod: string | null; notes: string | null; agentId: string | null; commissionBps: number | null; commissionPaid: boolean };
type AgentOpt = { id: string; fullName: string; code: string; commissionBps: number };

export function SaleForm({ clients, animals, agents, clientId, sale }: { clients: Opt[]; animals: Opt[]; agents: AgentOpt[]; clientId?: string; sale?: SaleDraft }) {
  const [state, action] = useActionState<FormState, FormData>(saveSaleAction, {});
  const initialAgent = sale ? (sale.agentId ?? "") : (clients.find((c) => c.id === clientId)?.agentId ?? "");
  const locked = sale?.commissionPaid ?? false; // con la comisión ya pagada, valor y comisionista quedan fijos
  const [agentId, setAgentId] = useState<string>(initialAgent);
  const [pct, setPct] = useState(() => {
    if (sale?.commissionBps != null) return String(sale.commissionBps / 100);
    const a = agents.find((x) => x.id === initialAgent);
    return a ? String(a.commissionBps / 100) : "";
  });
  const pickAgent = (id: string) => {
    setAgentId(id);
    const a = agents.find((x) => x.id === id);
    setPct(a ? String(a.commissionBps / 100) : "");
  };
  const [animal, setAnimal] = useState<Opt | undefined>(() => animals.find((a) => a.id === sale?.animalId));
  const [price, setPrice] = useState<string>(sale ? String(sale.priceCop) : "");
  const [qty, setQty] = useState(String(sale?.quantity ?? 1));
  const e = (k: string) => state.fields?.[k];
  const total = (Number(price) || 0) * (Number(qty) || 0);

  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      {sale && <input type="hidden" name="id" value={sale.id} />}
      <section className="card p-5 md:p-6">
        {locked && <p className="mb-5 rounded-xl bg-warn/10 px-4 py-3 text-sm text-warn">La comisión de esta venta ya se pagó: el valor, la cantidad y el comisionista no se pueden cambiar. Para hacerlo, primero deshaga ese pago en Comisionistas.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Cliente *" name="clientId" error={e("clientId")}>
            <select
              id="clientId"
              name="clientId"
              defaultValue={sale?.clientId ?? clientId ?? ""}
              className="field"
              required
              onChange={(ev) => {
                // Si el cliente llegó por un comisionista, se propone su comisión.
                const c = clients.find((x) => x.id === ev.target.value);
                if (!sale) pickAgent(c?.agentId ?? "");
              }}
            >
              <option value="" disabled>Seleccione…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
          <Field label="Bovino / producto *" name="animalId" error={e("animalId")}>
            <select
              id="animalId"
              name="animalId"
              defaultValue={sale?.animalId ?? ""}
              className="field"
              required
              onChange={(ev) => {
                const a = animals.find((x) => x.id === ev.target.value);
                setAnimal(a);
                if (a?.price && !locked) setPrice(String(a.price));
              }}
            >
              <option value="" disabled>Seleccione…</option>
              {animals.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </Field>
          <Field label={`Cantidad${animal?.units != null ? ` (disponibles: ${animal.units})` : ""}`} name="quantity" error={e("quantity")}>
            <input id="quantity" name="quantity" inputMode="numeric" value={qty} readOnly={locked} onChange={(ev) => setQty(ev.target.value)} className="field" />
          </Field>
          <Field label="Precio unitario (COP) *" name="priceCop" error={e("priceCop")}>
            <input id="priceCop" name="priceCop" inputMode="numeric" value={price} readOnly={locked} onChange={(ev) => setPrice(ev.target.value)} className="field" required />
          </Field>
          <Field label="Estado" name="status">
            <select id="status" name="status" defaultValue={sale?.status ?? "cotizada"} className="field">
              {Object.entries(labels.saleStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Fecha" name="saleDate">
            <input id="saleDate" type="date" name="saleDate" defaultValue={sale?.saleDate ?? todayBogota()} className="field" />
          </Field>
          <Field label="Forma de pago" name="paymentMethod">
            <select id="paymentMethod" name="paymentMethod" className="field" defaultValue={sale?.paymentMethod ?? ""}>
              <option value="">—</option>
              {[...new Set(["Transferencia", "Efectivo", "Crédito", "Financiación", "Permuta", ...(sale?.paymentMethod ? [sale.paymentMethod] : [])])].map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Comisionista" name="agentId">
            <select id="agentId" name="agentId" value={agentId} disabled={locked} onChange={(ev) => pickAgent(ev.target.value)} className="field disabled:opacity-40">
              <option value="">Sin comisionista</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName} · /r/{a.code}</option>)}
            </select>
          </Field>
          <Field label="Comisión (%)" name="commissionPct" error={e("commissionPct")}>
            <input id="commissionPct" name="commissionPct" value={pct} onChange={(ev) => setPct(ev.target.value)} disabled={!agentId || locked} className="field disabled:opacity-40" inputMode="decimal" placeholder="—" />
          </Field>
          <Field label="Notas" name="notes" className="md:col-span-2">
            <textarea id="notes" name="notes" defaultValue={sale?.notes ?? ""} className="field !min-h-20" />
          </Field>
        </div>
        <div className="mt-6 flex items-center justify-between rounded-2xl bg-gold/10 px-5 py-4">
          <span className="text-sm text-mist">Total</span>
          <span className="font-display text-2xl text-gold tabular-nums">{formatCop(total)}</span>
        </div>
        {agentId && (
          <div className="mt-2 flex items-center justify-between rounded-2xl border border-gold/20 px-5 py-3 text-sm">
            <span className="text-mist">Comisión para {agents.find((a) => a.id === agentId)?.fullName.split(" ")[0]}</span>
            <span className="font-semibold tabular-nums text-gold">{formatCop(Math.round((total * (Number(pct.replace(",", ".")) || 0)) / 100))}</span>
          </div>
        )}
        <p className="mt-3 text-xs text-dim">Al marcar Reservada, Pagada o Entregada, el inventario se actualiza automáticamente. La comisión queda «Por pagar» cuando la venta está Pagada o Entregada.</p>
      </section>
      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex justify-end"><Submit>{sale ? "Guardar cambios" : "Registrar venta"}</Submit></div>
    </form>
  );
}
