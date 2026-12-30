"use client";
import Link from "next/link";
import { useState } from "react";
import { FileDown, MessageCircle, Receipt } from "lucide-react";
import { addInteractionAction, type FormState } from "@/app/admin/actions";
import type { ClientStage } from "@/lib/client-stages";
import { intlPhone } from "@/lib/ranchers";
import type { QuoteOptions } from "@/server/quotes";
import { FormDialogBody } from "./crud";
import { QuoteFields } from "./quote-fields";

type Client = { id: string; name: string };

/** Después de guardar: las cotizaciones listas para enviar. Sin cotizaciones no hay nada que mostrar y la ventana se cierra. */
export const quotesReady = (clientId: string) => (r: FormState) => {
  if (!r.data?.quotes) return null;
  const list = JSON.parse(r.data.quotes) as { id: string; label: string; total: string }[];
  return {
    title: list.length > 1 ? `${list.length} cotizaciones listas` : "Cotización lista",
    body: (
      <>
        <ul className="divide-y divide-line">
          {list.map((q) => <li key={q.id}><Link href={`/admin/ventas/${q.id}`} className="flex min-h-11 items-center justify-between gap-4 py-2.5 text-sm hover:text-gold"><span className="min-w-0 break-words">{q.label}</span><span className="shrink-0 font-semibold tabular-nums">{q.total}</span></Link></li>)}
        </ul>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Link href={`/admin/clientes/${clientId}/cotizaciones?ver=${list.map((q) => q.id).join(",")}`} className="btn btn-ghost"><FileDown className="h-4 w-4" /> Ver y guardar PDF</Link>
          <a href={`https://wa.me/${intlPhone(r.data.phone) ?? ""}?text=${encodeURIComponent(r.data.message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-gold"><MessageCircle className="h-4 w-4" /> Enviar por WhatsApp</a>
        </div>
      </>
    ),
  };
};

export function QuoteDialog({ client, stage, options, onClose }: { client: Client; stage: ClientStage; options: QuoteOptions; onClose: () => void }) {
  const [n, setN] = useState(1);
  const save = (prev: FormState, fd: FormData) => addInteractionAction(prev, fd).catch(() => ({ error: "No se pudo guardar. Revise su conexión e intente de nuevo." }));
  return (
    <FormDialogBody action={save} title="Cotizar" submit={n > 1 ? `Crear ${n} cotizaciones` : "Crear cotización"} onClose={onClose} done={quotesReady(client.id)}>
      <p className="-mt-3 text-sm text-mist">{client.name}</p>
      <input type="hidden" name="clientId" value={client.id} />
      <input type="hidden" name="type" value="nota" />
      <QuoteFields options={options} start onCount={setN} />
      <label className="block"><span className="label">Llamarlo para saber qué decidió (opcional)</span><input type="date" name="nextFollowUp" className="field" /></label>
      <input type="hidden" name="nextStep" value="Preguntar por la cotización" />
      {(stage === "prospecto" || stage === "contactado" || stage === "inactivo") && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" name="stage" value="negociacion" defaultChecked className="h-5 w-5 shrink-0 accent-[#c8a15a]" /> Pasarlo a En negociación</label>
      )}
    </FormDialogBody>
  );
}

export function QuoteButton({ className = "btn btn-gold btn-sm", ...p }: { client: Client; stage: ClientStage; options: QuoteOptions; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}><Receipt className="h-4 w-4" /> Cotizar</button>
      {open && <QuoteDialog {...p} onClose={() => setOpen(false)} />}
    </>
  );
}
