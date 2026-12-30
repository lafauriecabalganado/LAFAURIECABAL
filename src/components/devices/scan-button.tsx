"use client";
import { ScanLine } from "lucide-react";
import { useDevices } from "./hub";

/** Acceso rápido: escanear con cámara y estado de los lectores conectados. */
export function ScanButton({ variant }: { variant: "side" | "icon" }) {
  const hub = useDevices();
  const n = hub.connected;
  if (variant === "icon") {
    return (
      <button onClick={() => hub.openCamera()} aria-label="Escanear" className="relative grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-ivory active:scale-90">
        <ScanLine className="h-5 w-5" strokeWidth={1.8} />
        {n > 0 && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-ok shadow-[0_0_8px_var(--color-ok)]" />}
      </button>
    );
  }
  // Menú lateral: un solo botón; el punto verde dice que hay un lector conectado.
  return (
    <button type="button" onClick={() => hub.openCamera()} aria-label="Escanear con la cámara" title={n ? `Escanear · ${n} ${n === 1 ? "lector conectado" : "lectores conectados"}` : "Escanear con la cámara"} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-gold transition-colors hover:border-gold/40">
      <ScanLine className="h-[18px] w-[18px]" strokeWidth={1.8} />
      {n > 0 && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-ok" />}
    </button>
  );
}
