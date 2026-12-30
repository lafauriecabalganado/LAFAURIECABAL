"use client";
import { useState } from "react";
import { Copy, FilePlus2, Trash2, X } from "lucide-react";
import { formatCop, labels, todayBogota } from "@/lib/format";
import { computeSale, isLive, taxDefaults } from "@/lib/tax";
import type { QuoteOptions } from "@/server/quotes";
import { MoneyInput } from "./money-input";

type Draft = { key: number; items: { animalId: string; quantity: string; price: string }[]; discount: string; notes: string };
const max = 10;
const small = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-mist transition-colors md:h-9 md:w-9";

/** Una o varias cotizaciones dentro de otra ventana. Cada una queda en Ventas con su propio número. */
export function QuoteFields({ options, start, onCount }: { options: QuoteOptions; start?: boolean; onCount?: (n: number) => void }) {
  const [drafts, setDrafts] = useState<Draft[]>(start ? [{ key: 0, items: [], discount: "", notes: "" }] : []);
  const byId = new Map(options.animals.map((a) => [a.id, a]));
  const put = (next: Draft[]) => { setDrafts(next); onCount?.(next.length); };
  const edit = (key: number, v: Partial<Draft>) => put(drafts.map((d) => (d.key === key ? { ...d, ...v } : d)));
  const nextKey = Math.max(0, ...drafts.map((d) => d.key)) + 1;
  const add = (from?: Draft) => put([...drafts, { items: [], discount: "", notes: "", ...from, key: nextKey }]);
  const today = todayBogota();

  return (
    <div className="space-y-3">
      <input type="hidden" name="quotes" value={JSON.stringify(drafts.map((d) => ({ items: d.items.map((i) => ({ animalId: i.animalId, quantity: i.quantity, priceCop: i.price })), discountCop: d.discount, notes: d.notes })))} />
      {drafts.map((d, n) => {
        const items = d.items.flatMap((i) => {
          const a = byId.get(i.animalId);
          return a ? [{ type: a.type, quantity: Number(i.quantity) || 0, priceCop: Number(i.price) || 0, ivaKind: options.rules.iva[a.type].kind, ivaBps: options.rules.iva[a.type].bps }] : [];
        });
        const m = computeSale({ items, discountCop: Number(d.discount) || 0, freightCop: 0, date: today, tax: taxDefaults(options.rules), rules: options.rules });
        const free = options.animals.filter((a) => !d.items.some((i) => i.animalId === a.id));
        const line = (k: number, v: Partial<Draft["items"][number]>) => edit(d.key, { items: d.items.map((x, j) => (j === k ? { ...x, ...v } : x)) });
        return (
          <section key={d.key} aria-label={`Cotización ${n + 1}`} className="rounded-2xl border border-line bg-white/[0.02] p-4">
            <div className="-mt-1.5 -mr-2 mb-2 flex items-center">
              <h3 className="mr-auto text-sm font-medium">{drafts.length > 1 ? `Cotización ${n + 1}` : "Cotización"}</h3>
              {d.items.length > 0 && drafts.length < max && <button type="button" onClick={() => add(d)} title="Copiar como otra opción" aria-label={`Copiar cotización ${n + 1}`} className={`${small} hover:bg-white/5 hover:text-gold`}><Copy className="h-4 w-4" strokeWidth={1.7} /></button>}
              {(!start || drafts.length > 1) && <button type="button" onClick={() => put(drafts.filter((x) => x.key !== d.key))} title="Quitar" aria-label={`Quitar cotización ${n + 1}`} className={`${small} hover:bg-bad/10 hover:text-bad`}><Trash2 className="h-4 w-4" strokeWidth={1.7} /></button>}
            </div>
            {d.items.length > 0 && (
              <ul className="mb-3 space-y-3">
                {d.items.map((i, k) => {
                  const a = byId.get(i.animalId);
                  if (!a) return null;
                  const live = isLive(a.type);
                  return (
                    <li key={i.animalId}>
                      <div className="flex items-start gap-2">
                        <p className="min-w-0 flex-1 text-sm leading-snug break-words">{a.name}<span className="block text-xs text-mist">{[labels.productType[a.type], a.breed, a.status === "reservado" && "apartado para otro cliente"].filter(Boolean).join(" · ")}</span></p>
                        <button type="button" onClick={() => edit(d.key, { items: d.items.filter((_, j) => j !== k) })} aria-label={`Quitar ${a.name}`} className={`${small} -mt-2 -mr-2 hover:bg-white/5 hover:text-ivory`}><X className="h-4 w-4" /></button>
                      </div>
                      <div className={live ? "mt-2" : "mt-2 grid grid-cols-[88px_1fr] gap-2"}>
                        {!live && <input inputMode="numeric" value={i.quantity} onChange={(e) => line(k, { quantity: e.target.value.replace(/\D/g, "").slice(0, 6) })} aria-label={`Cantidad de ${a.name}`} className="field tabular-nums" />}
                        <MoneyInput value={i.price} onChange={(price) => line(k, { price })} aria-label={live ? `Precio de ${a.name}` : `Precio por unidad de ${a.name}`} placeholder={live ? "Precio" : "Precio por unidad"} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <select value="" aria-label={`Agregar a la cotización ${n + 1}`} disabled={!free.length} onChange={(e) => { const a = byId.get(e.target.value); if (a) edit(d.key, { items: [...d.items, { animalId: a.id, quantity: "1", price: a.price ? String(a.price) : "" }] }); }} className="field">
              <option value="" disabled>{!free.length ? "No hay más animales ni productos" : d.items.length ? "Agregar otro animal o producto…" : "Elija un animal o producto…"}</option>
              {free.map((a) => <option key={a.id} value={a.id}>{[a.name, a.breed, labels.productType[a.type], a.registration].filter(Boolean).join(" · ")}</option>)}
            </select>
            {d.items.length > 0 && (
              <>
                <div className="mt-3 grid gap-3 sm:grid-cols-[150px_1fr]">
                  <label className="block"><span className="label">Descuento</span><MoneyInput value={d.discount} onChange={(discount) => edit(d.key, { discount })} placeholder="0" /></label>
                  <label className="block"><span className="label">Nota para el cliente (opcional)</span><input value={d.notes} onChange={(e) => edit(d.key, { notes: e.target.value })} maxLength={500} className="field" placeholder="Ej.: incluye transporte a la finca" /></label>
                </div>
                <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-sm"><span className="text-mist">Total{m.iva > 0 && ` con ${formatCop(m.iva)} de IVA`}</span><span className="font-display text-xl text-gold tabular-nums">{formatCop(m.total)}</span></p>
              </>
            )}
          </section>
        );
      })}
      {drafts.length < max && (
        <button type="button" onClick={() => add()} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-4 text-sm text-mist transition-colors hover:border-gold/50 hover:text-gold"><FilePlus2 className="h-4 w-4" strokeWidth={1.7} /> {drafts.length ? "Agregar otra cotización" : "Preparar cotización"}</button>
      )}
      {drafts.length > 0 && <label className="block"><span className="label">{drafts.length > 1 ? "Valen hasta" : "Vale hasta"}</span><input type="date" name="validUntil" min={today} defaultValue={options.validUntil} className="field" /></label>}
    </div>
  );
}
