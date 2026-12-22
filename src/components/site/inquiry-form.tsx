"use client";
import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { submitInquiry, type InquiryState } from "@/app/(site)/actions";
import { track } from "./analytics";

export function InquiryForm({ animalId, animalName }: { animalId?: string; animalName?: string }) {
  const [state, action, pending] = useActionState<InquiryState, FormData>(submitInquiry, {});
  const err = (k: string) => state.fields?.[k] && <p className="mt-1 text-xs text-bad">{state.fields[k]}</p>;

  if (state.ok) {
    return (
      <div className="card flex flex-col items-center p-10 text-center animate-fade-up">
        <CheckCircle2 className="h-12 w-12 text-gold" strokeWidth={1.3} />
        <p className="font-display mt-4 text-2xl">Solicitud recibida</p>
        <p className="mt-2 text-sm text-mist">Un asesor genético le contactará en menos de 24 horas hábiles.</p>
      </div>
    );
  }

  return (
    <form action={action} onSubmit={() => track("cta_click", animalId ?? "contacto")} className="space-y-4" noValidate>
      {animalId && <input type="hidden" name="animalId" value={animalId} />}
      <div className="hidden" aria-hidden>
        <label>No llenar <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Nombre completo</label>
          <input id="name" name="name" className="field" autoComplete="name" required />
          {err("name")}
        </div>
        <div>
          <label className="label" htmlFor="phone">Celular / WhatsApp</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" className="field" autoComplete="tel" />
          {err("phone")}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input id="email" name="email" type="email" inputMode="email" className="field" autoComplete="email" required />
          {err("email")}
        </div>
        <div>
          <label className="label" htmlFor="city">Ciudad / municipio</label>
          <input id="city" name="city" className="field" autoComplete="address-level2" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="message">¿Qué está buscando?</label>
        <textarea
          id="message"
          name="message"
          className="field"
          required
          defaultValue={animalName ? `Me interesa ${animalName}. ` : ""}
          placeholder="Raza, tipo de producto, cantidad, objetivo de su programa…"
        />
        {err("message")}
      </div>
      <label className="flex items-start gap-3 text-xs leading-relaxed text-mist">
        <input type="checkbox" name="dataConsent" className="mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]" required />
        <span>
          Autorizo el tratamiento de mis datos personales conforme a la{" "}
          <Link href="/privacidad" className="text-gold underline-offset-4 hover:underline">política de tratamiento de datos</Link>{" "}
          (Ley 1581 de 2012) para ser contactado comercialmente.
        </span>
      </label>
      {err("dataConsent")}
      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <button className="btn btn-gold w-full" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {pending ? "Enviando…" : "Enviar solicitud"}
      </button>
    </form>
  );
}
