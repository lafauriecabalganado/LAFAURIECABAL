"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Camera, Radio, Scale, X } from "lucide-react";
import { useDevices } from "./hub";
import type { DeviceKind } from "@/lib/devices/profiles";

/**
 * Campo de texto con lectura por dispositivo: el botón deja el campo "esperando" y la siguiente
 * lectura de cualquier lector conectado (o de la cámara) se escribe aquí.
 */
export function ScanField({
  name,
  defaultValue,
  kind = "rfid",
  placeholder,
  camera = true,
  className,
  inputMode,
  transform,
}: {
  name: string;
  defaultValue?: string;
  kind?: DeviceKind;
  placeholder?: string;
  camera?: boolean;
  className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  transform?: (v: string) => string;
}) {
  const hub = useDevices();
  const input = useRef<HTMLInputElement>(null);
  const cancel = useRef<(() => void) | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [flash, setFlash] = useState(false);

  const put = (v: string) => {
    if (!input.current) return;
    input.current.value = transform ? transform(v) : v;
    input.current.dispatchEvent(new Event("input", { bubbles: true }));
    setFlash(true);
    setTimeout(() => setFlash(false), 900);
  };

  const listen = () => {
    if (active) return stop();
    setWaiting(true);
    cancel.current = hub.capture({
      kind,
      label: name,
      handler: (r) => {
        setWaiting(false);
        cancel.current = null;
        put(r.value);
      },
    });
  };
  const stop = () => {
    cancel.current?.();
    cancel.current = null;
    setWaiting(false);
  };
  useEffect(() => () => cancel.current?.(), []);
  // Si otro campo toma la captura, este deja de esperar.
  const active = waiting && hub.capturing?.label === name;

  const ReadIcon = kind === "scale" ? Scale : Radio;
  const live = kind === "scale" ? hub.liveWeight : null;

  return (
    <div>
      <div className="relative flex gap-2">
        <input
          ref={input}
          id={name}
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          inputMode={inputMode}
          className={clsx("field min-w-0 flex-1 font-mono transition-shadow duration-500", flash && "!border-gold shadow-[0_0_0_4px_rgb(200_161_90_/_0.25)]", className)}
        />
        <button
          type="button"
          onClick={listen}
          aria-label={active ? "Cancelar lectura" : kind === "scale" ? "Leer báscula" : "Leer con lector"}
          title={active ? "Cancelar" : kind === "scale" ? "Tomar peso de la báscula" : "Leer con un lector conectado"}
          className={clsx(
            "grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl border transition-all duration-300",
            active ? "radar border-gold bg-gold/15 text-gold" : "border-line bg-white/[0.04] text-mist hover:border-gold/50 hover:text-gold",
          )}
        >
          {active ? <X className="h-5 w-5" /> : <ReadIcon className="h-5 w-5" strokeWidth={1.8} />}
        </button>
        {camera && kind !== "scale" && (
          <button
            type="button"
            onClick={() => hub.openCamera({ title: "Escanee el código", onText: (t) => put(t) })}
            aria-label="Escanear con la cámara"
            title="Escanear con la cámara"
            className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl border border-line bg-white/[0.04] text-mist transition-colors hover:border-gold/50 hover:text-gold"
          >
            <Camera className="h-5 w-5" strokeWidth={1.8} />
          </button>
        )}
      </div>
      {active && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-gold-soft">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
          {kind === "scale" ? "Esperando peso estable de la báscula…" : "Acerque el lector al chip o dispare la pistola…"}
          {hub.connected === 0 && (
            <span className="text-dim">
              (sin lectores Bluetooth/USB conectados; los de modo teclado funcionan igual · <Link href="/admin/dispositivos" className="text-gold underline">vincular</Link>)
            </span>
          )}
        </p>
      )}
      {live && !active && (
        <button type="button" onClick={() => put(String(live.kg))} className="mt-2 text-xs text-gold-soft underline-offset-2 hover:underline">
          Báscula: {live.kg} kg · usar este peso
        </button>
      )}
    </div>
  );
}
