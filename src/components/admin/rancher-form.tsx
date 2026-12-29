"use client";
import Link from "next/link";
import { useActionState } from "react";
import { saveRancherAction, type FormState } from "@/app/admin/actions";
import type { Rancher } from "@/db/schema";
import { directoryDepartments, rancherStatus } from "@/lib/ranchers";
import { keepValues, Submit } from "./submit";
import { Field } from "./ui";

export function RancherForm({ rancher: r }: { rancher?: Rancher }) {
  const [state, action] = useActionState<FormState, FormData>(saveRancherAction, {});
  const e = (k: string) => state.fields?.[k];
  const many = (r?.farms.length ?? 0) > 1;
  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      {r && <input type="hidden" name="id" value={r.id} />}
      <section className="card grid gap-4 p-5 md:grid-cols-2 md:p-6">
        <Field label="Nombre *" name="fullName" error={e("fullName")}><input id="fullName" name="fullName" defaultValue={r?.fullName} className="field" required /></Field>
        <Field label="Documento" name="docNumber" error={e("docNumber")}><input id="docNumber" name="docNumber" inputMode="numeric" defaultValue={r?.docNumber ?? ""} className="field" /></Field>
        <Field label="Celular" name="phone" error={e("phone")}><input id="phone" name="phone" type="tel" defaultValue={r?.phone ?? ""} className="field" /></Field>
        <Field label="Correo" name="email" error={e("email")}><input id="email" name="email" type="email" defaultValue={r?.email ?? ""} className="field" /></Field>
        <Field label="Departamento *" name="department" error={e("department")}>
          <select id="department" name="department" defaultValue={r?.department ?? ""} className="field" required>
            <option value="" disabled>Elija uno</option>
            {directoryDepartments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Municipio *" name="municipality" error={e("municipality")}><input id="municipality" name="municipality" defaultValue={r?.municipality} className="field" required /></Field>
        <Field label="Vereda" name="vereda" error={e("vereda")}><input id="vereda" name="vereda" defaultValue={r?.vereda ?? ""} className="field" /></Field>
        <Field label={many ? "Animales en la finca principal" : "Animales"} name="animals" error={e("animals")}><input id="animals" name="animals" type="number" min={0} inputMode="numeric" defaultValue={r ? (r.farms[0]?.animals ?? r.animals) : ""} className="field" /></Field>
        <Field label="Estado" name="status">
          <select id="status" name="status" defaultValue={r?.status ?? "sin_contactar"} className="field">
            {Object.entries(rancherStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Notas" name="notes" error={e("notes")} className="md:col-span-2"><textarea id="notes" name="notes" defaultValue={r?.notes ?? ""} className="field !min-h-28" /></Field>
      </section>
      {state.error && <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex justify-end gap-2"><Link href={r ? `/admin/directorio/${r.id}` : "/admin/directorio"} className="btn btn-ghost">Cancelar</Link><Submit>{r ? "Guardar cambios" : "Agregar"}</Submit></div>
    </form>
  );
}
