"use client";
import { useActionState } from "react";
import clsx from "clsx";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { toggleTaskAction, type FormState } from "@/app/admin/actions";
import { eventDoneAction } from "@/app/admin/ranch-actions";

/** Círculo para dar una tarea por hecha, o un enlace para dejarla pendiente otra vez. */
export function TaskCheck({ id, name, done, of = "cliente" }: { id: string; name: string; done?: boolean; of?: "cliente" | "sanidad" }) {
  const save = of === "sanidad" ? eventDoneAction : toggleTaskAction;
  const [state, action, pending] = useActionState<FormState, FormData>((prev, fd) => save(prev, fd).catch(() => ({ error: "Sin conexión" })), {});
  const label = done ? `Dejar pendiente: ${name}` : `Marcar como hecha: ${name}`;
  return (
    <form action={action} className="shrink-0">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="done" value={done ? "0" : "1"} />
      <button disabled={pending} title={state.error ?? (done ? "Dejar pendiente" : "Marcar como hecha")} aria-label={label} className="group grid h-11 w-11 place-items-center md:h-9 md:w-9">
        <span className={clsx("grid h-6 w-6 place-items-center rounded-full border transition-colors", state.error ? "border-bad text-bad" : done ? "border-transparent text-dim group-hover:text-gold" : "border-mist/50 text-transparent group-hover:border-ok group-hover:text-ok")}>
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin text-mist" /> : done ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
        </span>
      </button>
    </form>
  );
}
