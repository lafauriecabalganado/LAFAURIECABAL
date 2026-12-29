"use client";
import Link from "next/link";
import { useActionState } from "react";
import { saveInquiryAction, type FormState } from "@/app/admin/actions";
import type { inquiries } from "@/db/schema";
import { labels } from "@/lib/format";
import { serviceOptions } from "@/lib/offer";
import { keepValues, Submit } from "./submit";
import { Field } from "./ui";

export function InquiryForm({ inquiry: q }: { inquiry?: typeof inquiries.$inferSelect }) {
  const [state, action] = useActionState<FormState, FormData>(saveInquiryAction, {});
  const e = (k: string) => state.fields?.[k];
  const converted = q?.status === "convertida";
  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      {q && <input type="hidden" name="id" value={q.id} />}
      <section className="card grid gap-4 p-5 md:grid-cols-2 md:p-6">
        <Field label="Nombre *" name="name" error={e("name")}><input id="name" name="name" defaultValue={q?.name} className="field" required /></Field>
        <Field label="Teléfono" name="phone" error={e("phone")}><input id="phone" name="phone" type="tel" defaultValue={q?.phone ?? ""} className="field" /></Field>
        <Field label="Correo" name="email" error={e("email")}><input id="email" name="email" type="email" defaultValue={q?.email ?? ""} className="field" /></Field>
        <Field label="Finca o empresa" name="company" error={e("company")}><input id="company" name="company" defaultValue={q?.company ?? ""} className="field" /></Field>
        <Field label="Ciudad" name="city" error={e("city")}><input id="city" name="city" defaultValue={q?.city ?? ""} className="field" /></Field>
        <Field label="País" name="country" error={e("country")}><input id="country" name="country" defaultValue={q ? (q.country ?? "") : "Colombia"} className="field" /></Field>
        <Field label="Servicio" name="service">
          <select id="service" name="service" defaultValue={q?.service ?? ""} className="field">
            <option value="">Ninguno en especial</option>
            {Object.entries(serviceOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Estado" name="status">
          {converted ? <p className="field flex items-center text-mist">Ya es cliente</p> : (
            <select id="status" name="status" defaultValue={q?.status ?? "nueva"} className="field">
              {(["nueva", "en_gestion", "descartada"] as const).map((s) => <option key={s} value={s}>{labels.inquiryStatus[s]}</option>)}
            </select>
          )}
        </Field>
        <Field label="Qué necesita *" name="message" error={e("message")} className="md:col-span-2"><textarea id="message" name="message" defaultValue={q?.message} className="field !min-h-28" required /></Field>
        <label className="flex items-start gap-3 text-sm text-mist md:col-span-2">
          <input type="checkbox" name="dataConsent" defaultChecked={q?.dataConsent} className="mt-0.5 h-5 w-5 accent-[#c8a15a]" /> La persona autorizó el tratamiento de sus datos
        </label>
      </section>
      {state.error && <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex justify-end gap-2"><Link href="/admin/consultas" className="btn btn-ghost">Cancelar</Link><Submit>{q ? "Guardar cambios" : "Anotar consulta"}</Submit></div>
    </form>
  );
}
