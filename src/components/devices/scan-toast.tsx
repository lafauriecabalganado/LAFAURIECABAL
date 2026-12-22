"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect } from "react";
import { ArrowUpRight, Loader2, Plus, Radio, ScanBarcode, Search, X } from "lucide-react";
import { useDevices } from "./hub";
import { eidCountry } from "@/lib/devices/parse";
import { labels } from "@/lib/format";

/** Aviso flotante con cada lectura: muestra el bovino identificado o permite registrarlo. */
export function ScanToast() {
  const { toast, dismissToast } = useDevices();

  useEffect(() => {
    if (!toast || toast.pending) return;
    const t = setTimeout(dismissToast, 9000);
    return () => clearTimeout(t);
  }, [toast, dismissToast]);

  if (!toast) return null;
  const { reading: r, animal, pending } = toast;
  const Icon = r.kind === "eid" ? Radio : ScanBarcode;
  const country = r.kind === "eid" ? eidCountry(r.value) : null;
  const newHref = r.kind === "eid" ? `/admin/bovinos/nuevo?eid=${r.value}` : `/admin/bovinos/nuevo?codigo=${encodeURIComponent(r.value)}`;

  return (
    <div
      key={toast.key}
      role="status"
      aria-live="polite"
      className="slide-up fixed inset-x-3 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] z-[70] md:left-auto md:right-6 md:w-[400px] lg:bottom-6"
    >
      <div className="glass glow-border relative overflow-hidden rounded-[26px] border border-white/10 p-4 shadow-[0_30px_80px_-20px_rgb(0_0_0_/_0.8)]">
        <div className="flex items-start gap-3">
          <span className="gold-squircle grid h-11 w-11 shrink-0 place-items-center rounded-[14px]">
            <Icon className="h-5 w-5" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.7rem] tracking-[0.18em] text-gold uppercase">
              {r.kind === "eid" ? "Chip leído" : "Código leído"} · {toast.device}
            </p>
            <p className="mt-0.5 truncate font-mono text-lg">{r.display}</p>
            {country && <p className="text-xs text-dim">ISO 11784 · {country}</p>}
          </div>
          <button onClick={dismissToast} aria-label="Cerrar" className="rounded-full p-1.5 text-mist hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 border-t border-line pt-3">
          {pending ? (
            <p className="flex items-center gap-2 text-sm text-mist"><Loader2 className="h-4 w-4 animate-spin" /> Buscando en el inventario…</p>
          ) : animal ? (
            <Link href={`/admin/bovinos/${animal.id}`} onClick={dismissToast} className="group flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2 pr-3 transition-colors hover:bg-white/[0.08]">
              <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-smoke">
                {animal.photo && <img src={animal.photo} alt="" className="h-full w-full object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{animal.name}</span>
                <span className="block text-xs text-mist">{animal.breed} · {labels.status[animal.status as keyof typeof labels.status] ?? animal.status}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-gold transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto text-sm text-mist">{toast.error ?? "No está registrado en el inventario."}</p>
              {r.kind !== "eid" && (
                <Link href={`/admin/bovinos?q=${encodeURIComponent(r.value)}`} onClick={dismissToast} className="btn btn-ghost btn-sm"><Search className="h-3.5 w-3.5" /> Buscar</Link>
              )}
              <Link href={newHref} onClick={dismissToast} className="btn btn-gold btn-sm"><Plus className="h-3.5 w-3.5" /> Registrar</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
