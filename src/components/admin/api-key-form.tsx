"use client";
import { useActionState, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { createApiKeyAction, type FormState } from "@/app/admin/actions";
import { Submit } from "./submit";
import { API_SCOPES } from "@/lib/validation";

export function ScopeFields({ value }: { value?: string[] }) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="label">Permisos (mínimo privilegio)</legend>
      {API_SCOPES.map((s) => (
        <label key={s} className="chip cursor-pointer !px-3 !py-2 has-checked:!border-gold/50 has-checked:!text-gold">
          <input type="checkbox" name="scopes" value={s} className="accent-[#c8a15a]" defaultChecked={value ? value.includes(s) : s.endsWith(":read") && s !== "clients:read"} /> <span className="font-mono">{s}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function ApiKeyForm() {
  const [state, action] = useActionState<FormState, FormData>(createApiKeyAction, {});
  const [copied, setCopied] = useState(false);
  if (state.ok && state.data?.key) {
    return (
      <div className="rounded-2xl border border-gold/40 bg-gold/5 p-5">
        <p className="flex items-center gap-2 font-medium text-gold"><KeyRound className="h-4 w-4" /> Llave creada</p>
        <p className="mt-1 text-sm text-mist">Cópiela ahora: por seguridad no se volverá a mostrar.</p>
        <div className="mt-3 flex gap-2">
          <code className="field flex-1 overflow-x-auto font-mono text-xs leading-[2.2]">{state.data.key}</code>
          <button type="button" className="btn btn-gold btn-sm" onClick={async () => { await navigator.clipboard.writeText(state.data!.key); setCopied(true); }}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_180px]">
        <input name="name" placeholder="Nombre (p. ej. Portal aliado, ERP)" className="field" required />
        <select name="expiresInDays" className="field" defaultValue="365" aria-label="Vigencia">
          <option value="30">Vence en 30 días</option>
          <option value="90">Vence en 90 días</option>
          <option value="365">Vence en 1 año</option>
          <option value="">Sin vencimiento</option>
        </select>
      </div>
      <ScopeFields />
      {state.error && <p className="text-sm text-bad">{state.fields?.scopes ?? state.error}</p>}
      <Submit className="btn-gold btn-sm">Generar llave</Submit>
    </form>
  );
}
