"use client";
import { useActionState } from "react";
import { submitInquiry, type InquiryState } from "@/app/(site)/actions";
import { serviceOptions, type ServiceKey } from "@/lib/offer";
import { track } from "./analytics";
import { CountryField, FormEnd, Labeled, Sent } from "./form-parts";

/** Contacto. Con `full` pide también finca, país y servicio de interés. */
export function InquiryForm({ animalId, animalName, full = false, service }: { animalId?: string; animalName?: string; full?: boolean; service?: ServiceKey }) {
  // React vacía el formulario al responder la acción: se conserva lo escrito para corregir solo lo marcado.
  const [state, action, pending] = useActionState<InquiryState & { prev?: Record<string, string> }, FormData>(async (s, fd) => {
    const r = await submitInquiry(s, fd);
    return r.ok ? r : { ...r, prev: Object.fromEntries([...fd].filter((e): e is [string, string] => typeof e[1] === "string")) };
  }, {});
  const errors = state.fields;
  const v = (k: string, d = "") => state.prev?.[k] ?? d;

  if (state.ok) return <Sent title="Solicitud recibida" text="Un asesor genético le contactará en menos de 24 horas hábiles." />;

  return (
    <form action={action} onSubmit={() => track("cta_click", animalId ?? service ?? "contacto")} className="space-y-4" noValidate>
      {animalId && <input type="hidden" name="animalId" value={animalId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled id="name" label="Nombre completo" errors={errors}><input id="name" name="name" defaultValue={v("name")} className="field" autoComplete="name" required /></Labeled>
        <Labeled id="phone" label="Celular / WhatsApp" errors={errors}><input id="phone" name="phone" defaultValue={v("phone")} type="tel" inputMode="tel" className="field" autoComplete="tel" /></Labeled>
        <Labeled id="email" label="Correo" errors={errors}><input id="email" name="email" defaultValue={v("email")} type="email" inputMode="email" className="field" autoComplete="email" required /></Labeled>
        {full && <Labeled id="company" label="Finca, empresa o asociación" errors={errors}><input id="company" name="company" defaultValue={v("company")} className="field" autoComplete="organization" /></Labeled>}
        {full && <CountryField errors={errors} value={state.prev?.country} />}
        <Labeled id="city" label="Ciudad / municipio" errors={errors}><input id="city" name="city" defaultValue={v("city")} className="field" autoComplete="address-level2" /></Labeled>
        {full && (
          <Labeled id="service" label="¿En qué le ayudamos?" errors={errors} className="sm:col-span-2">
            <select id="service" name="service" key={v("service", service)} defaultValue={v("service", service)} className="field">
              <option value="">Aún no estoy seguro</option>
              {Object.entries(serviceOptions).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Labeled>
        )}
      </div>
      <Labeled id="message" label="¿Qué está buscando?" errors={errors}>
        <textarea id="message" name="message" className="field" required defaultValue={v("message", animalName ? `Me interesa ${animalName}. ` : "")} placeholder="Raza, tipo de producto, cantidad, objetivo de su programa…" />
      </Labeled>
      <FormEnd consent={state.prev?.dataConsent === "on"} errors={errors} error={state.error} pending={pending} label="Enviar solicitud" />
    </form>
  );
}
