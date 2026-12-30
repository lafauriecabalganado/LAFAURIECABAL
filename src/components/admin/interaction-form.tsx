"use client";
import { useActionState, useState } from "react";
import clsx from "clsx";
import { addInteractionAction, type FormState } from "@/app/admin/actions";
import { activityIcon, type ActivityType } from "./activity-icon";
import { keepValues, Submit } from "./submit";
import { labels } from "@/lib/format";

const order = Object.keys(activityIcon) as ActivityType[];

type Value = { type: ActivityType; summary: string; nextStep: string | null; nextFollowUp: string | null };
type FieldsProps = {
  value?: Value;
  /** Cómo empieza y qué se pide cuando la actividad acompaña un cambio de etapa. */
  start?: ActivityType;
  placeholder?: string;
  /** Una tarea es algo por hacer: no sirve para contar qué se hizo. */
  noTask?: boolean;
  /** Con cotizaciones, contar qué se hizo es opcional. */
  optional?: boolean;
};

/** Qué se hizo y qué sigue: los mismos campos al anotar, al corregir y al cambiar de etapa. */
export function InteractionFields({ value, start = "nota", placeholder, noTask, optional }: FieldsProps) {
  const [type, setType] = useState<ActivityType>(value?.type ?? start);
  const task = type === "tarea";
  return (
    <>
      <div role="radiogroup" aria-label="Tipo de actividad" className="flex flex-wrap gap-1.5">
        {order.filter((k) => k !== "tarea" || !noTask).map((k) => {
          const Icon = activityIcon[k];
          return (
            <label key={k} className={clsx("flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs transition-colors has-focus-visible:outline-2 has-focus-visible:outline-gold md:min-h-9", type === k ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-mist hover:text-ivory")}>
              <input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} className="sr-only" />
              <Icon className="h-3.5 w-3.5" strokeWidth={1.8} /> {labels.interaction[k]}
            </label>
          );
        })}
      </div>
      <label className="block">
        <span className="label">{task ? "¿Qué hay que hacer?" : optional ? "¿Qué se hizo? (opcional)" : "¿Qué se hizo?"}</span>
        <textarea name="summary" defaultValue={value?.summary} className="field !min-h-24" maxLength={2000} placeholder={task ? "Ej.: enviarle fotos de las novillas" : (placeholder ?? "Ej.: preguntó por toros Brahman y pidió precios")} required={!optional} />
      </label>
      <div className={clsx("grid gap-3", !task && "sm:grid-cols-[1fr_170px]")}>
        {!task && (
          <label className="block">
            <span className="label">¿Qué sigue? (opcional)</span>
            <input name="nextStep" defaultValue={value?.nextStep ?? ""} maxLength={200} className="field" placeholder="Ej.: llamarlo para confirmar" />
          </label>
        )}
        <label className="block">
          <span className="label">{task ? "¿Para cuándo?" : "¿Cuándo?"}</span>
          <input type="date" name="nextFollowUp" defaultValue={value?.nextFollowUp ?? ""} required={task} className="field" />
        </label>
      </div>
    </>
  );
}

export function InteractionForm({ clientId }: { clientId: string }) {
  const [saved, setSaved] = useState(0);
  const [state, action] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await addInteractionAction(prev, fd);
    if (r.ok) setSaved((n) => n + 1); // formulario nuevo, en blanco
    return r;
  }, {});
  const errors = Object.values(state.fields ?? {});
  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <input type="hidden" name="clientId" value={clientId} />
      <div key={saved} className="space-y-4"><InteractionFields /></div>
      {state.error && <p role="alert" className="text-xs text-bad">{errors.length ? errors.join(" · ") : state.error}</p>}
      <div className="flex justify-end"><Submit className="btn-gold btn-sm">Guardar actividad</Submit></div>
    </form>
  );
}
