"use client";
import { useActionState } from "react";
import { saveClientAction, type FormState } from "@/app/admin/actions";
import { Field } from "./ui";
import { keepValues, Submit } from "./submit";
import { labels } from "@/lib/format";
import type { Client } from "@/db/schema";

const departamentos = ["Amazonas","Antioquia","Arauca","Atlántico","Bogotá D.C.","Bolívar","Boyacá","Caldas","Caquetá","Casanare","Cauca","Cesar","Chocó","Córdoba","Cundinamarca","Guainía","Guaviare","Huila","La Guajira","Magdalena","Meta","Nariño","Norte de Santander","Putumayo","Quindío","Risaralda","San Andrés","Santander","Sucre","Tolima","Valle del Cauca","Vaupés","Vichada"];

type AgentOpt = { id: string; fullName: string; code: string; active: boolean };

export function ClientForm({ client, agents = [] }: { client?: Client; agents?: AgentOpt[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveClientAction, {});
  const e = (k: string) => state.fields?.[k];
  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      {client && <input type="hidden" name="id" value={client.id} />}
      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Datos del cliente</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre o razón social *" name="fullName" error={e("fullName")} className="md:col-span-2">
            <input id="fullName" name="fullName" defaultValue={client?.fullName} className="field" required />
          </Field>
          <Field label="Tipo" name="type">
            <select id="type" name="type" defaultValue={client?.type ?? "persona"} className="field">
              <option value="persona">Persona natural</option>
              <option value="empresa">Empresa</option>
            </select>
          </Field>
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <Field label="Documento" name="docType">
              <select id="docType" name="docType" defaultValue={client?.docType ?? ""} className="field">
                <option value="">—</option>
                {["CC", "NIT", "CE", "PAS", "OTRO"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Número" name="docNumber" error={e("docNumber")}>
              <input id="docNumber" name="docNumber" defaultValue={client?.docNumber ?? ""} className="field" />
            </Field>
          </div>
          <Field label="Correo" name="email" error={e("email")}>
            <input id="email" type="email" name="email" inputMode="email" defaultValue={client?.email ?? ""} className="field" />
          </Field>
          <Field label="Celular / WhatsApp" name="phone" error={e("phone")}>
            <input id="phone" type="tel" name="phone" inputMode="tel" defaultValue={client?.phone ?? ""} className="field" />
          </Field>
          <Field label="Finca / hacienda" name="farmName">
            <input id="farmName" name="farmName" defaultValue={client?.farmName ?? ""} className="field" />
          </Field>
          <Field label="Municipio" name="city">
            <input id="city" name="city" defaultValue={client?.city ?? ""} className="field" />
          </Field>
          <Field label="Departamento" name="department">
            <select id="department" name="department" defaultValue={client?.department ?? ""} className="field">
              <option value="">—</option>
              {departamentos.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="País" name="country">
            <input id="country" name="country" defaultValue={client?.country ?? "Colombia"} className="field" />
          </Field>
        </div>
      </section>
      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Gestión comercial</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Estado" name="status">
            <select id="status" name="status" defaultValue={client?.status ?? "prospecto"} className="field">
              {Object.entries(labels.clientStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Comisionista que lo trajo" name="agentId">
            <select id="agentId" name="agentId" defaultValue={client?.agentId ?? ""} className="field">
              <option value="">Ninguno (venta directa)</option>
              {agents.filter((a) => a.active || a.id === client?.agentId).map((a) => <option key={a.id} value={a.id}>{a.fullName} · /r/{a.code}</option>)}
            </select>
          </Field>
          <Field label="¿Cómo nos conoció?" name="source">
            <select id="source" name="source" defaultValue={client?.source ?? "otro"} className="field">
              {Object.entries(labels.clientSource).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Intereses (separados por coma)" name="interests" className="md:col-span-2">
            <input id="interests" name="interests" defaultValue={client?.interests.join(", ")} className="field" placeholder="Brahman Rojo, Embriones, Toros reproductores" />
          </Field>
          <Field label="Notas internas" name="notes" className="md:col-span-2">
            <textarea id="notes" name="notes" defaultValue={client?.notes ?? ""} className="field" />
          </Field>
        </div>
        <label className="mt-5 flex items-start gap-3 text-sm text-mist">
          <input type="checkbox" name="dataConsent" defaultChecked={client?.dataConsent} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]" />
          El cliente autorizó el tratamiento de sus datos personales (Ley 1581 de 2012).
        </label>
      </section>
      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="sticky bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] z-10 flex justify-end lg:bottom-6">
        <Submit className="btn-gold shadow-2xl shadow-black">{client ? "Guardar cambios" : "Crear cliente"}</Submit>
      </div>
    </form>
  );
}
