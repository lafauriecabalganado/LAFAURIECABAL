"use client";
import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { saveSaleAction, type FormState } from "@/app/admin/actions";
import { Field } from "./ui";
import { MoneyInput } from "./money-input";
import { SaleTotals } from "./sale-totals";
import { keepValues, Submit } from "./submit";
import { formatCop, labels, todayBogota } from "@/lib/format";
import { computeSale, isLive, ivaKinds, taxDefaults, type IvaKind, type SaleTax, type TaxRules } from "@/lib/tax";
import type { Sellable } from "@/server/sales";

type ClientOpt = { id: string; label: string; company: boolean; agentId: string | null };
type AgentOpt = { id: string; fullName: string; code: string; commissionBps: number };
type LineDraft = { animalId: string; quantity: string; price: string; ivaKind: IvaKind; ivaPct: string };
export type SaleDraft = {
  id: string; clientId: string; status: string; saleDate: string; validUntil: string | null; dueDate: string | null; paymentMethod: string | null; notes: string | null;
  discountCop: number; freightCop: number; tax: Partial<SaleTax>; agentId: string | null; commissionBps: number | null; commissionPaid: boolean;
  items: { animalId: string; quantity: number; priceCop: number; ivaKind: IvaKind; ivaBps: number }[];
};

const num = (v: string) => Number(v.replace(",", ".")) || 0;
const pctOf = (bps: number) => String(bps / 100).replace(".", ",");
const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

type Props = { clients: ClientOpt[]; animals: Sellable[]; agents: AgentOpt[]; rules: TaxRules; simple: boolean; quoteDays: number; clientId?: string; sale?: SaleDraft };

export function SaleForm({ clients, animals, agents, rules, simple, quoteDays, clientId, sale }: Props) {
  const [state, action] = useActionState<FormState, FormData>(saveSaleAction, {});
  const e = (k: string) => state.fields?.[k];
  const locked = sale?.commissionPaid ?? false; // con la comisión ya pagada, el valor y el comisionista quedan fijos
  const byId = new Map(animals.map((a) => [a.id, a]));

  const [client, setClient] = useState(sale?.clientId ?? clientId ?? "");
  const firstClient = clients.find((c) => c.id === client);
  const [agentId, setAgentId] = useState(sale ? (sale.agentId ?? "") : (firstClient?.agentId ?? ""));
  const agentPct = (id: string) => { const a = agents.find((x) => x.id === id); return a ? pctOf(a.commissionBps) : ""; };
  const [pct, setPct] = useState(sale?.commissionBps != null ? pctOf(sale.commissionBps) : agentPct(agentId));
  const [lines, setLines] = useState<LineDraft[]>(() => (sale?.items ?? []).map((i) => ({ animalId: i.animalId, quantity: String(i.quantity), price: String(i.priceCop), ivaKind: i.ivaKind, ivaPct: pctOf(i.ivaBps) })));
  const [discount, setDiscount] = useState(sale?.discountCop ? String(sale.discountCop) : "");
  const [freight, setFreight] = useState(sale?.freightCop ? String(sale.freightCop) : "");
  const [date, setDate] = useState(sale?.saleDate ?? todayBogota());
  const [status, setStatus] = useState(sale?.status ?? "cotizada");
  const [tax, setTax] = useState<SaleTax>({ ...taxDefaults(rules, !!firstClient?.company && !simple), ...sale?.tax });
  const [ica, setIca] = useState(String(tax.reteIcaMil || "").replace(".", ","));

  const pickClient = (id: string) => {
    setClient(id);
    const c = clients.find((x) => x.id === id);
    if (sale) return;
    setAgentId(c?.agentId ?? "");
    setPct(agentPct(c?.agentId ?? ""));
    setTax((x) => ({ ...x, rete: !!c?.company && !simple }));
  };
  const add = (id: string) => {
    const a = byId.get(id);
    if (!a) return;
    const iva = rules.iva[a.type];
    setLines((l) => [...l, { animalId: id, quantity: "1", price: a.price ? String(a.price) : "", ivaKind: iva.kind, ivaPct: pctOf(iva.bps) }]);
  };
  const edit = (i: number, v: Partial<LineDraft>) => setLines((l) => l.map((x, k) => (k === i ? { ...x, ...v } : x)));
  const items = lines.map((l) => ({ animalId: l.animalId, quantity: Number(l.quantity) || 0, priceCop: Number(l.price) || 0, ivaKind: l.ivaKind, ivaBps: l.ivaKind === "gravado" ? Math.round(num(l.ivaPct) * 100) : 0 }));
  const taxNow = { ...tax, reteIcaMil: num(ica) };
  const m = computeSale({ items: items.map((i) => ({ ...i, type: byId.get(i.animalId)?.type ?? "ejemplar" })), discountCop: Number(discount) || 0, freightCop: Number(freight) || 0, date, tax: taxNow, rules });
  const free = animals.filter((a) => !lines.some((l) => l.animalId === a.id));
  const agent = agents.find((a) => a.id === agentId);

  return (
    <form action={action} onReset={keepValues} className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
      {sale && <input type="hidden" name="id" value={sale.id} />}
      {/* Un precio vacío se envía vacío para que el servidor lo pida. */}
      <input type="hidden" name="items" value={JSON.stringify(items.map((i, k) => ({ ...i, quantity: lines[k].quantity, priceCop: lines[k].price })))} />
      <input type="hidden" name="tax" value={JSON.stringify(taxNow)} />
      <input type="hidden" name="discountCop" value={discount} />
      <input type="hidden" name="freightCop" value={freight} />

      <div className="min-w-0 space-y-4">
        {locked && <p className="rounded-xl bg-warn/10 px-4 py-3 text-sm text-warn">La comisión de esta venta ya se pagó: el valor de los productos y el comisionista no se pueden cambiar. Para hacerlo, primero deshaga ese pago en Comisionistas.</p>}
        <section className="card p-5 md:p-6">
          <h2 className="eyebrow mb-5">Cliente y fechas</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Cliente *" name="clientId" error={e("clientId")} className="md:col-span-2">
              <select id="clientId" name="clientId" value={client} className="field" required onChange={(ev) => pickClient(ev.target.value)}>
                <option value="" disabled>Seleccione…</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Fecha de la venta" name="saleDate" error={e("saleDate")}>
              <input id="saleDate" type="date" name="saleDate" value={date} onChange={(ev) => setDate(ev.target.value)} className="field" required />
            </Field>
            {!sale && (
              <Field label="Estado" name="status">
                <select id="status" name="status" value={status} onChange={(ev) => setStatus(ev.target.value)} className="field">
                  {(["cotizada", "reservada", "pagada", "entregada"] as const).map((k) => <option key={k} value={k}>{labels.saleStatus[k]}</option>)}
                </select>
              </Field>
            )}
            {status === "cotizada" ? (
              <Field label="La cotización vale hasta" name="validUntil" error={e("validUntil")}>
                <input id="validUntil" key={sale ? "v" : date} type="date" name="validUntil" defaultValue={sale ? (sale.validUntil ?? "") : date && addDay(date, quoteDays)} className="field" />
              </Field>
            ) : (
              <Field label="Fecha límite de pago (si es a crédito)" name="dueDate" error={e("dueDate")}>
                <input id="dueDate" type="date" name="dueDate" defaultValue={sale?.dueDate ?? ""} className="field" />
              </Field>
            )}
            {sale && status === "cotizada" && <input type="hidden" name="dueDate" value={sale.dueDate ?? ""} />}
            {sale && status !== "cotizada" && <input type="hidden" name="validUntil" value={sale.validUntil ?? ""} />}
            <Field label="Forma de pago" name="paymentMethod">
              <select id="paymentMethod" name="paymentMethod" className="field" defaultValue={sale?.paymentMethod ?? ""}>
                <option value="">Sin definir</option>
                {[...new Set([...payMethods, ...(sale?.paymentMethod ? [sale.paymentMethod] : [])])].map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <h2 className="eyebrow mb-5">Animales y productos</h2>
          <ul className="space-y-3">
            {lines.map((l, i) => {
              const a = byId.get(l.animalId);
              const live = !a || isLive(a.type);
              const err = e(`items.${i}.priceCop`) ?? e(`items.${i}.quantity`);
              return (
                <li key={l.animalId} className="rounded-2xl border border-line bg-white/[0.02] p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{a?.name ?? "Producto"}</p>
                      {a && <p className="text-xs text-mist">{[labels.productType[a.type], a.breed, a.registration, !live && a.units != null && `${a.units} disponibles`].filter(Boolean).join(" · ")}</p>}
                    </div>
                    {!locked && <button type="button" onClick={() => setLines((x) => x.filter((_, k) => k !== i))} aria-label={`Quitar ${a?.name ?? "producto"}`} className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-mist hover:bg-bad/10 hover:text-bad"><Trash2 className="h-4 w-4" strokeWidth={1.7} /></button>}
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {!live && <label className="block"><span className="label">Cantidad</span><input inputMode="numeric" value={l.quantity} readOnly={locked} onChange={(ev) => edit(i, { quantity: ev.target.value.replace(/\D/g, "").slice(0, 6) })} className="field tabular-nums" /></label>}
                    <label className={live ? "col-span-2 block" : "block"}><span className="label">{live ? "Precio sin IVA" : "Precio por unidad"}</span><MoneyInput value={l.price} readOnly={locked} onChange={(price) => edit(i, { price })} /></label>
                    <label className={l.ivaKind === "gravado" ? "block" : "col-span-2 block"}><span className="label">IVA</span><select value={l.ivaKind} onChange={(ev) => edit(i, { ivaKind: ev.target.value as IvaKind, ivaPct: ev.target.value === "gravado" && !num(l.ivaPct) ? "19" : l.ivaPct })} className="field">{Object.entries(ivaKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    {l.ivaKind === "gravado" && <label className="block"><span className="label">Tarifa de IVA (%)</span><input inputMode="decimal" value={l.ivaPct} onChange={(ev) => edit(i, { ivaPct: ev.target.value })} className="field tabular-nums" /></label>}
                  </div>
                  {err && <p className="mt-2 text-xs text-bad">{err}</p>}
                </li>
              );
            })}
          </ul>
          {!locked && (free.length > 0 || !lines.length) && (
            <label className="mt-3 block">
              <span className="label">{lines.length ? "Agregar otro" : "Agregue lo que se vende *"}</span>
              <select value="" onChange={(ev) => add(ev.target.value)} className="field">
                <option value="" disabled>{free.length ? "Elija un animal o producto…" : "No hay animales ni productos disponibles"}</option>
                {free.map((a) => <option key={a.id} value={a.id}>{[a.name, a.breed, labels.productType[a.type], a.registration].filter(Boolean).join(" · ")}</option>)}
              </select>
            </label>
          )}
          {e("items") && <p className="mt-2 text-xs text-bad">{e("items")}</p>}
          <div className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <label className="block"><span className="label">Descuento</span><MoneyInput value={discount} readOnly={locked} onChange={setDiscount} placeholder="0" /></label>
            <label className="block"><span className="label">Flete que se cobra al comprador</span><MoneyInput value={freight} onChange={setFreight} placeholder="0" /></label>
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <h2 className="eyebrow mb-2">Retenciones que practica el comprador</h2>
          <p className="mb-4 text-xs leading-relaxed text-mist">Se descuentan de lo que usted recibe. Las empresas suelen retener; las personas naturales, casi nunca. Confírmelo con el comprador.</p>
          <div className="space-y-4">
            <Toggle checked={tax.rete} onChange={(rete) => setTax({ ...tax, rete })} label="Retención en la fuente" hint={simple ? "Usted está en el Régimen Simple: normalmente no le deben retener." : undefined} />
            {tax.rete && (
              <div className="grid gap-3 sm:grid-cols-2">
                {m.rete.map((g) => (
                  <div key={g.key} className="rounded-2xl border border-line p-4">
                    <label className="block"><span className="label">{g.key === "agro" ? "Animales (%)" : "Semen y embriones (%)"}</span>
                      <PctInput bps={g.bps} onChange={(v) => setTax({ ...tax, [g.key === "agro" ? "reteAgroBps" : "reteComprasBps"]: v })} />
                    </label>
                    <p className={`mt-2 text-xs leading-relaxed ${g.reaches ? "text-mist" : "text-warn"}`}>{g.reaches ? `Supera la base mínima de ${formatCop(g.min)}.` : `No se retiene: no llega a la base mínima de ${formatCop(g.min)}.`} ({g.units} UVT)</p>
                  </div>
                ))}
              </div>
            )}
            {(m.iva > 0 || tax.reteIva) && <Toggle checked={tax.reteIva} onChange={(reteIva) => setTax({ ...tax, reteIva })} label="ReteIVA" hint={`Solo si el comprador es agente retenedor de IVA. Es el ${pctOf(tax.reteIvaBps)} % del IVA.`} />}
            <label className="block max-w-xs"><span className="label">ReteICA (por mil)</span><input inputMode="decimal" value={ica} onChange={(ev) => setIca(ev.target.value.replace(/[^\d.,]/g, ""))} className="field tabular-nums" placeholder="0" /></label>
            <p className="text-xs leading-relaxed text-dim">La producción ganadera primaria no paga ICA (Ley 14 de 1983, art. 39). Llénelo solo si el municipio del comprador se lo retiene.</p>
          </div>
        </section>

        <section className="card p-5 md:p-6">
          <h2 className="eyebrow mb-5">Comisión y notas</h2>
          <div className="grid gap-4 md:grid-cols-[1fr_140px]">
            <Field label="Comisionista" name="agentId">
              <select id="agentId" name="agentId" value={agentId} disabled={locked} onChange={(ev) => { setAgentId(ev.target.value); setPct(agentPct(ev.target.value)); }} className="field disabled:opacity-40">
                <option value="">Sin comisionista</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
              </select>
            </Field>
            <Field label="Comisión (%)" name="commissionPct" error={e("commissionPct")}>
              <input id="commissionPct" name="commissionPct" value={pct} onChange={(ev) => setPct(ev.target.value)} disabled={!agentId || locked} className="field disabled:opacity-40" inputMode="decimal" placeholder="—" />
            </Field>
            {agent && <p className="-mt-1 text-xs text-mist md:col-span-2">A {agent.fullName} le corresponden {formatCop(Math.round((m.subtotal * num(pct)) / 100))}. La comisión se calcula sin IVA ni flete.</p>}
            {locked && <input type="hidden" name="agentId" value={agentId} />}
            <Field label="Notas" name="notes" className="md:col-span-2">
              <textarea id="notes" name="notes" defaultValue={sale?.notes ?? ""} className="field !min-h-20" maxLength={2000} placeholder="Salen en la cotización" />
            </Field>
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-8">
        <section className="card p-5 md:p-6">
          <h2 className="eyebrow mb-4">Resumen</h2>
          <SaleTotals m={m} />
          {!m.uvt.exact && <p className="mt-4 rounded-xl bg-warn/10 px-3.5 py-3 text-xs leading-relaxed text-warn">Falta la UVT de {date.slice(0, 4)}: se usó la de {m.uvt.year}. Agréguela en Configuración → Ventas e impuestos.</p>}
          {!sale && status === "pagada" && <p className="mt-4 text-xs leading-relaxed text-mist">Se registrará un pago por {formatCop(m.net)} con la fecha de la venta.</p>}
          {!sale && status !== "cotizada" && <p className="mt-2 text-xs leading-relaxed text-mist">Los animales y las unidades se descuentan del inventario.</p>}
          {state.error && <p role="alert" className="mt-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
          <Submit className="btn-gold mt-5 w-full">{sale ? "Guardar cambios" : status === "cotizada" ? "Crear cotización" : "Registrar venta"}</Submit>
        </section>
      </aside>
    </form>
  );
}

export const payMethods = ["Transferencia", "Efectivo", "Cheque", "Crédito", "Financiación", "Permuta"];

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]" />
      <span className="text-sm">{label}{hint && <span className="mt-0.5 block text-xs leading-relaxed text-mist">{hint}</span>}</span>
    </label>
  );
}

function PctInput({ bps, onChange }: { bps: number; onChange: (bps: number) => void }) {
  const [text, setText] = useState(pctOf(bps));
  return <input inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); onChange(Math.min(10_000, Math.max(0, Math.round(num(e.target.value) * 100)))); }} className="field tabular-nums" />;
}
