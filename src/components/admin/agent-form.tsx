"use client";
import { useActionState, useState } from "react";
import { Link2 } from "lucide-react";
import { saveAgentAction, type FormState } from "@/app/admin/actions";
import type { Agent } from "@/db/schema";
import { suggestCode } from "@/lib/referral";
import { Field } from "./ui";
import { keepValues, Submit } from "./submit";

export function AgentForm({ agent, base }: { agent?: Omit<Agent, "portalTokenHash">; base: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveAgentAction, {});
  const [name, setName] = useState(agent?.fullName ?? "");
  const [code, setCode] = useState(agent?.code ?? "");
  const [touched, setTouched] = useState(!!agent);
  const [pct, setPct] = useState(agent ? String(agent.commissionBps / 100) : "3");
  const e = (k: string) => state.fields?.[k];
  const shownCode = touched ? code : suggestCode(name);
  const example = Math.round(48_000_000 * (Number(pct.replace(",", ".")) || 0) / 100);

  return (
    <form action={action} onReset={keepValues} className="space-y-5">
      {agent && <input type="hidden" name="id" value={agent.id} />}
      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Datos del comisionista</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre completo *" name="fullName" error={e("fullName")} className="md:col-span-2">
            <input id="fullName" name="fullName" value={name} onChange={(ev) => setName(ev.target.value)} className="field" required autoComplete="off" />
          </Field>
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <Field label="Documento" name="docType">
              <select id="docType" name="docType" defaultValue={agent?.docType ?? "CC"} className="field">
                <option value="">—</option>
                {["CC", "NIT", "CE", "PAS", "OTRO"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Número" name="docNumber" error={e("docNumber")}>
              <input id="docNumber" name="docNumber" defaultValue={agent?.docNumber ?? ""} className="field" inputMode="numeric" />
            </Field>
          </div>
          <Field label="Celular / WhatsApp" name="phone" error={e("phone")}>
            <input id="phone" name="phone" defaultValue={agent?.phone ?? ""} className="field" inputMode="tel" placeholder="+57 300 000 0000" />
          </Field>
          <Field label="Correo" name="email" error={e("email")}>
            <input id="email" name="email" type="email" defaultValue={agent?.email ?? ""} className="field" />
          </Field>
          <Field label="Ciudad / zona" name="city">
            <input id="city" name="city" defaultValue={agent?.city ?? ""} className="field" placeholder="Montería, Córdoba" />
          </Field>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Link y comisión</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Código del link *" name="code" error={e("code")}>
            <input
              id="code"
              name="code"
              value={shownCode}
              onChange={(ev) => { setTouched(true); setCode(ev.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); }}
              className="field font-mono"
              maxLength={24}
              required
            />
          </Field>
          <Field label="Comisión por venta (%) *" name="commissionPct" error={e("commissionPct")}>
            <input id="commissionPct" name="commissionPct" value={pct} onChange={(ev) => setPct(ev.target.value)} className="field" inputMode="decimal" required />
          </Field>
        </div>
        <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-gold/20 bg-gold/[0.06] p-4 text-sm md:flex-row md:items-center md:justify-between">
          <span className="flex min-w-0 items-center gap-2 text-mist">
            <Link2 className="h-4 w-4 shrink-0 text-gold" />
            <span className="truncate font-mono text-ivory">{base.replace(/^https?:\/\//, "")}/r/{shownCode || "codigo"}</span>
          </span>
          <span className="text-xs text-dim">Ejemplo: venta de $ 48.000.000 → comisión <b className="text-gold">{new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(example)}</b></span>
        </div>
        <p className="mt-3 text-xs text-dim">El % se puede ajustar en cada venta. Cambiarlo aquí no modifica comisiones ya registradas.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label="¿Cómo se le paga? (Nequi, Daviplata, banco…)" name="payoutInfo" className="md:col-span-2">
            <input id="payoutInfo" name="payoutInfo" defaultValue={agent?.payoutInfo ?? ""} className="field" placeholder="Nequi 300 000 0000" />
          </Field>
          <Field label="Notas internas" name="notes" className="md:col-span-2">
            <textarea id="notes" name="notes" defaultValue={agent?.notes ?? ""} className="field !min-h-20" />
          </Field>
        </div>
        <div className="mt-5 space-y-3">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="active" defaultChecked={agent?.active ?? true} className="h-5 w-5 accent-[#c8a15a]" /> Activo (su link registra visitas y comisiones)
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="dataConsent" defaultChecked={agent?.dataConsent ?? false} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]" />
            <span>Cuento con su autorización para el tratamiento de sus datos personales (Ley 1581 de 2012).</span>
          </label>
          {e("dataConsent") && <p className="text-xs text-bad">{e("dataConsent")}</p>}
        </div>
      </section>
      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex justify-end"><Submit>{agent ? "Guardar cambios" : "Crear comisionista"}</Submit></div>
    </form>
  );
}
