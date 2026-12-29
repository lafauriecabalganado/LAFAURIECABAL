"use client";
import { useActionState, useEffect, useRef } from "react";
import { addInteractionAction, type FormState } from "@/app/admin/actions";
import { Submit } from "./submit";
import { labels } from "@/lib/format";

/** Tipo, próximo seguimiento y resumen: los mismos campos al anotar y al corregir. */
export function InteractionFields({ value }: { value?: { type: string; summary: string; nextFollowUp: string | null } }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <select name="type" className="field" defaultValue={value?.type ?? "llamada"} aria-label="Tipo">
          {Object.entries(labels.interaction).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" name="nextFollowUp" defaultValue={value?.nextFollowUp ?? ""} className="field" aria-label="Próximo seguimiento" title="Próximo seguimiento" />
      </div>
      <textarea name="summary" defaultValue={value?.summary} className="field !min-h-20" placeholder="¿Qué se habló? Próximos pasos…" aria-label="Qué se habló" required />
    </>
  );
}

export function InteractionForm({ clientId }: { clientId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addInteractionAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="clientId" value={clientId} />
      <InteractionFields />
      {state.error && <p className="text-xs text-bad">{state.fields?.summary ?? state.error}</p>}
      <Submit className="btn-ghost btn-sm w-full">Registrar interacción</Submit>
    </form>
  );
}
