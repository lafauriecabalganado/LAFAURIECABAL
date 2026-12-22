"use client";
import Link from "next/link";
import clsx from "clsx";
import { Camera, ScanLine } from "lucide-react";
import { useDevices } from "./hub";

/** Acceso rápido: escanear con cámara y estado de los lectores conectados. */
export function ScanButton({ variant }: { variant: "wide" | "icon" }) {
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
  return (
    <div className="flex gap-2">
      <button onClick={() => hub.openCamera()} className="glass flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/10 text-sm transition-colors hover:border-gold/40">
        <Camera className="h-4 w-4 text-gold" /> Escanear
      </button>
      <Link
        href="/admin/dispositivos"
        title={n ? `${n} lector${n === 1 ? "" : "es"} conectado${n === 1 ? "" : "s"}` : "Lectores"}
        className={clsx("relative grid h-11 w-11 place-items-center rounded-2xl border transition-colors", n ? "border-ok/30 text-ok" : "border-white/10 text-mist hover:text-ivory")}
      >
        <ScanLine className="h-4 w-4" />
        {n > 0 && <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-ok px-1 text-[0.6rem] font-bold text-ink">{n}</span>}
      </Link>
    </div>
  );
}
