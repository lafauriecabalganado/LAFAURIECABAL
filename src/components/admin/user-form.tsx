"use client";
import { useActionState, useState } from "react";
import { createUserAction, type FormState } from "@/app/admin/actions";
import { PasswordInput } from "./password-input";
import { keepValues, Submit } from "./submit";

export function UserForm() {
  const [created, setCreated] = useState(0);
  const [state, action] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await createUserAction(prev, fd);
    if (r.ok) setCreated((n) => n + 1); // formulario nuevo, en blanco
    return r;
  }, {});
  return (
    <form action={action} onReset={keepValues}>
      <div key={created} className="grid items-start gap-3 md:grid-cols-2">
        <input name="name" placeholder="Nombre" aria-label="Nombre" className="field" required />
        <input name="email" type="email" placeholder="Correo" aria-label="Correo" className="field" required autoComplete="off" />
        <PasswordInput placeholder="Contraseña temporal (12+ caracteres)" label="Contraseña temporal" required />
        <select name="role" className="field" defaultValue="vendedor" aria-label="Rol">
          <option value="vendedor">Vendedor</option>
          <option value="lector">Lector (solo consulta)</option>
          <option value="admin">Administrador</option>
        </select>
      </div>
      {state.error && <p role="alert" className="mt-3 text-sm text-bad">{Object.values(state.fields ?? {})[0] ?? state.error}</p>}
      {state.ok && <p role="status" className="mt-3 text-sm text-ok">Usuario creado. Compártale la contraseña por un canal seguro.</p>}
      <div className="mt-3"><Submit className="btn-gold btn-sm">Crear usuario</Submit></div>
    </form>
  );
}
