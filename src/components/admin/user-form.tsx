"use client";
import { useActionState, useEffect, useRef } from "react";
import { createUserAction, type FormState } from "@/app/admin/actions";
import { Submit } from "./submit";

export function UserForm() {
  const [state, action] = useActionState<FormState, FormData>(createUserAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-3 md:grid-cols-2">
      <input name="name" placeholder="Nombre" className="field" required />
      <input name="email" type="email" placeholder="Correo" className="field" required autoComplete="off" />
      <input name="password" type="password" placeholder="Contraseña temporal (12+ caracteres)" className="field" required autoComplete="new-password" />
      <select name="role" className="field" defaultValue="vendedor" aria-label="Rol">
        <option value="vendedor">Vendedor</option>
        <option value="lector">Lector (solo consulta)</option>
        <option value="admin">Administrador</option>
      </select>
      {state.error && <p className="text-sm text-bad md:col-span-2">{Object.values(state.fields ?? {})[0] ?? state.error}</p>}
      {state.ok && <p className="text-sm text-ok md:col-span-2">Usuario creado. Compártale la contraseña por un canal seguro.</p>}
      <div className="md:col-span-2"><Submit className="btn-gold btn-sm">Crear usuario</Submit></div>
    </form>
  );
}
