"use client";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import clsx from "clsx";

export function Submit({ children, className, confirm }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={clsx("btn", className ?? "btn-gold")}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/** React vacía el formulario al terminar la acción. Si hubo un error, lo escrito debe seguir ahí. */
export const keepValues = (e: React.FormEvent<HTMLFormElement>) => e.preventDefault();
