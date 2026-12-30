"use client";
/** Pesos con puntos de miles mientras se escribe. `value` son solo dígitos. */
export function MoneyInput({ value, onChange, ...rest }: { value: string; onChange: (digits: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-dim">$</span>
      <input {...rest} inputMode="numeric" autoComplete="off" className={`field !pl-7 tabular-nums ${rest.className ?? ""}`} value={value === "" ? "" : Number(value).toLocaleString("es-CO")} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 13))} />
    </span>
  );
}
