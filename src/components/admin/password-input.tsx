"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const min = 12;

/** Clave nueva, con ojo para verla y cuánto le falta para ser válida. */
export function PasswordInput({ placeholder, required, label }: { placeholder: string; required?: boolean; label?: string }) {
  const [show, setShow] = useState(false);
  const [n, setN] = useState(0);
  const Icon = show ? EyeOff : Eye;
  return (
    <span className="block">
      <span className="relative block">
        <input name="password" type={show ? "text" : "password"} aria-label={label} placeholder={placeholder} required={required} minLength={min} onChange={(e) => setN(e.target.value.length)} className="field !pr-12" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <button type="button" onClick={() => setShow(!show)} title={show ? "Ocultar" : "Ver"} aria-label={show ? "Ocultar contraseña" : "Ver contraseña"} aria-pressed={show} className="absolute top-1/2 right-1 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-mist hover:text-gold"><Icon className="h-[18px] w-[18px]" strokeWidth={1.7} /></button>
      </span>
      {n > 0 && n < min && <span className="mt-1.5 block text-xs text-warn">{min - n === 1 ? "Falta 1 carácter" : `Faltan ${min - n} caracteres`}</span>}
    </span>
  );
}
