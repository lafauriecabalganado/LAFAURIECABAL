"use client";
import { useState } from "react";
import clsx from "clsx";
import { addInteractionAction, type FormState } from "@/app/admin/actions";
import { clientStageKeys, clientStages, type ClientStage } from "@/lib/client-stages";
import type { QuoteOptions } from "@/server/quotes";
import { FormDialogBody } from "./crud";
import type { ActivityType } from "./activity-icon";
import { InteractionFields } from "./interaction-form";
import { quotesReady } from "./quote-dialog";
import { QuoteFields } from "./quote-fields";

const hints: Record<ClientStage, { start: ActivityType; placeholder: string }> = {
  prospecto: { start: "nota", placeholder: "Ej.: volvió a escribir y hay que retomarlo" },
  contactado: { start: "llamada", placeholder: "Ej.: lo llamé y pidió fotos de las novillas" },
  negociacion: { start: "nota", placeholder: "Ej.: le envié cotización por 3 toros Brahman" },
  activo: { start: "nota", placeholder: "Ej.: confirmó la compra y pagó el anticipo" },
  inactivo: { start: "nota", placeholder: "Ej.: ya compró en otra parte; retomar en seis meses" },
};

type Props = { client: { id: string; name: string }; stage: ClientStage; options?: QuoteOptions | null; onClose: () => void; onSave?: () => void };

/** Al pasar un cliente de etapa se anota qué se hizo. Si se cancela, no cambia nada. */
export function StageDialog({ client, stage, options, onClose, onSave }: Props) {
  const [quotes, setQuotes] = useState(0);
  const save = async (prev: FormState, fd: FormData): Promise<FormState> => {
    onSave?.();
    return addInteractionAction(prev, fd).catch(() => ({ error: "No se pudo guardar. Revise su conexión e intente de nuevo." }));
  };
  return (
    <FormDialogBody action={save} title={`Pasar a ${clientStages[stage]}`} submit="Guardar y pasar" onClose={onClose} done={quotesReady(client.id)}>
      <p className="-mt-3 text-sm text-mist">{client.name}</p>
      <input type="hidden" name="clientId" value={client.id} />
      <input type="hidden" name="stage" value={stage} />
      <InteractionFields noTask optional={quotes > 0} {...hints[stage]} />
      {options && stage !== "inactivo" && <QuoteFields options={options} onCount={setQuotes} />}
    </FormDialogBody>
  );
}

/** Camino del cliente por las etapas. Tocar una lo pasa a ella. */
export function StagePath({ client, stage, canMove, options }: { client: { id: string; name: string }; stage: ClientStage; canMove: boolean; options?: QuoteOptions | null }) {
  const [to, setTo] = useState<ClientStage | null>(null);
  const at = clientStageKeys.indexOf(stage);
  return (
    <>
      <ol aria-label="Etapa del cliente" className="card mb-4 grid grid-cols-5 gap-1.5 p-3 md:gap-2 md:p-4">
        {clientStageKeys.map((k, i) => {
          const on = k === stage;
          const passed = stage !== "inactivo" && i < at;
          return (
            <li key={k} aria-current={on ? "step" : undefined}>
              <button type="button" disabled={!canMove || on} onClick={() => setTo(k)} title={canMove && !on ? `Pasar a ${clientStages[k]}` : undefined} className="group flex min-h-11 w-full flex-col items-stretch gap-2 text-left">
                <span className={clsx("h-1.5 rounded-full transition-colors", on ? (k === "inactivo" ? "bg-mist" : "bg-gold") : passed ? "bg-gold/40" : "bg-white/10 group-enabled:group-hover:bg-white/25")} />
                <span className={clsx("text-[10px] leading-tight md:text-xs", on ? "font-semibold text-ivory" : "text-mist group-enabled:group-hover:text-ivory")}>{clientStages[k]}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {to && <StageDialog client={client} stage={to} options={options} onClose={() => setTo(null)} />}
    </>
  );
}
