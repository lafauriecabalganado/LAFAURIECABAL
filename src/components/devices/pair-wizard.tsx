"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ArrowLeft, Bluetooth, BluetoothSearching, Camera, Check, ChevronRight, Keyboard, Loader2, Nfc, Server, Usb, X, type LucideIcon,
} from "lucide-react";
import { saveDeviceAction } from "@/app/admin/actions";
import { KINDS, PROFILES, TRANSPORTS, profileById, type DeviceKind, type Transport } from "@/lib/devices/profiles";
import { unsupportedReason } from "@/lib/devices/transports";
import { kindIcon } from "./kind-icon";
import { useDevices, type HubDevice } from "./hub";

export const transportIcon: Record<Transport, LucideIcon> = {
  ble: BluetoothSearching, bt_serial: Bluetooth, usb_serial: Usb, hid: Keyboard, camera: Camera, nfc: Nfc, api: Server,
};

type Step = "kind" | "profile" | "transport" | "connect" | "name";
const ORDER: Step[] = ["kind", "profile", "transport", "connect", "name"];

export function PairWizard({ onClose }: { onClose: () => void }) {
  const hub = useDevices();
  const router = useRouter();
  const [step, setStep] = useState<Step>("kind");
  const [kind, setKind] = useState<DeviceKind | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [transport, setTransport] = useState<Transport | null>(null);
  const [name, setName] = useState("");
  const [baud, setBaud] = useState("9600");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tested, setTested] = useState<string | null>(null);
  const tmpId = `tmp-${useId().replace(/[^\w]/g, "")}`;
  const releaseCapture = useRef<(() => void) | null>(null);

  const profile = profileId ? profileById(profileId) : undefined;
  const needsLink = transport === "ble" || transport === "bt_serial" || transport === "usb_serial" || transport === "nfc";
  const draft: HubDevice | null = useMemo(
    () =>
      kind && transport
        ? {
            id: tmpId,
            name: name || profile?.name || KINDS[kind].label,
            kind,
            transport,
            profile: profileId ?? "generic",
            config: { ...(profile?.defaults ?? {}), ...(transport.endsWith("serial") ? { baudRate: Number(baud) || 9600 } : {}) },
          }
        : null,
    [kind, transport, name, profile, profileId, baud, tmpId],
  );
  const state = hub.states[tmpId];

  // Durante la prueba, la siguiente lectura se muestra aquí en vez del aviso global.
  useEffect(() => {
    if (step !== "connect") return;
    releaseCapture.current = hub.capture({ kind: kind ?? undefined, label: "wizard", handler: (r) => setTested(r.display) });
    return () => releaseCapture.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, tested]);

  const close = () => {
    if (hub.states[tmpId]) void hub.disconnect(tmpId);
    onClose();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const back = () => setStep(ORDER[Math.max(0, ORDER.indexOf(step) - 1)]);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    const r = await saveDeviceAction({ name: draft.name, kind: draft.kind, transport: draft.transport, profile: draft.profile, config: draft.config });
    setSaving(false);
    if (!r.ok || !r.id) return setError(r.error ?? "No se pudo guardar.");
    hub.rekey(tmpId, r.id);
    router.refresh();
    onClose();
  };

  const progress = (ORDER.indexOf(step) + 1) / ORDER.length;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-md sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Vincular dispositivo">
      <div className="slide-up relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] border border-white/10 bg-coal shadow-[0_-30px_120px_-40px_rgb(200_161_90_/_0.5)] sm:rounded-[32px]">
        <div className="h-1 bg-white/5">
          <div className="h-full bg-gradient-to-r from-gold-deep via-gold to-gold-soft transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-coal/90 px-5 py-4 backdrop-blur sm:px-7">
          {step !== "kind" ? (
            <button onClick={back} aria-label="Atrás" className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-mist hover:text-ivory"><ArrowLeft className="h-4 w-4" /></button>
          ) : (
            <span className="h-9 w-9" />
          )}
          <div className="flex-1 text-center">
            <p className="eyebrow !text-[0.62rem]">Paso {ORDER.indexOf(step) + 1} de {ORDER.length}</p>
            <p className="font-display text-xl">Vincular dispositivo</p>
          </div>
          <button onClick={close} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-mist hover:text-ivory"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-5 sm:p-7">
          {step === "kind" && (
            <>
              <h3 className="mb-1 text-lg font-medium">¿Qué va a vincular?</h3>
              <p className="mb-5 text-sm text-mist">Lectores de chips, pistolas de códigos, básculas o NFC.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(Object.keys(KINDS) as DeviceKind[]).map((k) => {
                  const Icon = kindIcon[k];
                  return (
                    <button key={k} onClick={() => { setKind(k); setProfileId(null); setTransport(null); setStep("profile"); }} className="card group flex items-start gap-4 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-gold/40">
                      <span className="gold-squircle shine grid h-12 w-12 shrink-0 place-items-center rounded-[15px]"><Icon className="h-6 w-6" strokeWidth={1.8} /></span>
                      <span>
                        <span className="block font-medium">{KINDS[k].label}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-mist">{KINDS[k].hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === "profile" && kind && (
            <>
              <h3 className="mb-1 text-lg font-medium">Marca y modelo</h3>
              <p className="mb-5 text-sm text-mist">Así se ajustan la velocidad y el formato de lectura. Si no está, elija uno genérico.</p>
              <ul className="space-y-2">
                {PROFILES.filter((p) => p.kind === kind).map((p) => (
                  <li key={p.id}>
                    <button onClick={() => { setProfileId(p.id); setTransport(null); setName(p.name); setBaud(String(p.defaults?.baudRate ?? 9600)); setStep("transport"); }} className="card flex w-full items-center gap-4 p-4 text-left transition-colors hover:border-gold/40">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.7rem] tracking-[0.16em] text-gold uppercase">{p.brand}</span>
                        <span className="block font-medium">{p.name}</span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          {p.transports.map((t) => <span key={t} className="rounded-full bg-white/5 px-2 py-0.5 text-[0.65rem] text-mist">{TRANSPORTS[t].short}</span>)}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-dim" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {step === "transport" && profile && (
            <>
              <h3 className="mb-1 text-lg font-medium">Tipo de conexión</h3>
              <p className="mb-5 text-sm text-mist">{profile.note ?? "Elija cómo se comunica el equipo con este computador o celular."}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.transports.map((t) => {
                  const Icon = transportIcon[t];
                  const ok = hub.support[t];
                  return (
                    <button
                      key={t}
                      disabled={!ok}
                      onClick={() => { setTransport(t); setTested(null); setStep(t === "camera" || t === "api" ? "name" : "connect"); }}
                      className={clsx("card flex items-start gap-3 p-4 text-left transition-all", ok ? "hover:-translate-y-0.5 hover:border-gold/40" : "cursor-not-allowed opacity-45")}
                    >
                      <span className={clsx("grid h-11 w-11 shrink-0 place-items-center rounded-[14px]", ok ? "bg-gold/12 text-gold" : "bg-white/5 text-dim")}><Icon className="h-5 w-5" /></span>
                      <span>
                        <span className="block font-medium">{TRANSPORTS[t].label}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-mist">{ok ? TRANSPORTS[t].hint : unsupportedReason[t]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === "connect" && transport && draft && (
            <>
              <h3 className="mb-1 text-lg font-medium">{needsLink ? "Conectar y probar" : "Probar el lector"}</h3>
              <p className="mb-5 text-sm text-mist">
                {transport === "bt_serial" && "1) Empareje el lector en Ajustes › Bluetooth del computador. 2) Pulse «Buscar» y elija el puerto del lector."}
                {transport === "ble" && "Encienda el lector y acérquelo. Pulse «Buscar» y elíjalo en la lista del navegador."}
                {transport === "usb_serial" && "Conecte el cable USB. Pulse «Buscar» y elija el puerto del lector."}
                {transport === "nfc" && "Pulse «Activar» y acerque la etiqueta a la parte trasera del teléfono."}
                {transport === "hid" && "Configure el lector en modo teclado (HID) y empárejelo o conéctelo. Haga una lectura ahora: no hace falta tener un campo seleccionado."}
              </p>

              {transport.endsWith("serial") && (
                <label className="mb-4 flex items-center gap-3 text-sm text-mist">
                  Velocidad
                  <select value={baud} onChange={(e) => setBaud(e.target.value)} className="field !h-10 !w-36 !py-0">
                    {["2400", "4800", "9600", "19200", "38400", "57600", "115200"].map((b) => <option key={b} value={b}>{b} baudios</option>)}
                  </select>
                </label>
              )}

              <div className="relative grid place-items-center overflow-hidden rounded-[28px] border border-line bg-[radial-gradient(60%_60%_at_50%_40%,rgb(200_161_90_/_0.14),transparent)] px-6 py-10 text-center">
                <span className={clsx("relative grid h-24 w-24 place-items-center rounded-[30px]", tested ? "bg-ok/15 text-ok" : "gold-squircle", !tested && (state?.status === "connected" || transport === "hid") && "radar")}>
                  {tested ? <Check className="h-10 w-10" strokeWidth={2.4} /> : state?.status === "connecting" ? <Loader2 className="h-9 w-9 animate-spin" /> : (() => { const I = transportIcon[transport]; return <I className="h-10 w-10" strokeWidth={1.7} />; })()}
                </span>
                <p className="mt-5 text-sm font-medium">
                  {tested
                    ? "¡Lectura recibida!"
                    : state?.status === "connected"
                      ? `Conectado: ${state.label}. Acerque un chip o haga una lectura…`
                      : state?.status === "connecting"
                        ? "Conectando…"
                        : transport === "hid"
                          ? "Esperando una lectura del lector…"
                          : "Listo para buscar el dispositivo"}
                </p>
                {tested && <p className="mt-2 rounded-xl bg-white/5 px-4 py-2 font-mono text-lg text-gold-soft">{tested}</p>}
                {state?.status === "error" && <p className="mt-2 max-w-sm text-xs text-bad">{state.error}</p>}

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {needsLink && state?.status !== "connected" && (
                    <button onClick={() => void hub.connect(draft)} disabled={state?.status === "connecting"} className="btn btn-gold">
                      {transport === "nfc" ? "Activar NFC" : "Buscar dispositivo"}
                    </button>
                  )}
                  {(state?.status === "connected" || transport === "hid") && !tested && (
                    <button onClick={() => hub.inject(kind === "scale" ? "452.5 kg" : "982 000123456789", draft)} className="btn btn-ghost btn-sm">Simular lectura</button>
                  )}
                  {tested && <button onClick={() => setTested(null)} className="btn btn-ghost btn-sm">Probar otra vez</button>}
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button onClick={() => setStep("name")} disabled={needsLink && state?.status !== "connected"} className="btn btn-gold disabled:opacity-40">
                  Continuar <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          {step === "name" && draft && (
            <>
              <h3 className="mb-1 text-lg font-medium">Póngale un nombre</h3>
              <p className="mb-5 text-sm text-mist">Para reconocerlo en el CRM, por ejemplo «Bastón manga principal».</p>
              <input value={name} onChange={(e) => setName(e.target.value)} className="field" autoFocus maxLength={80} />
              <div className="card mt-5 grid grid-cols-2 gap-4 p-4 text-sm">
                <div><p className="text-xs text-dim">Tipo</p><p>{KINDS[draft.kind].label}</p></div>
                <div><p className="text-xs text-dim">Conexión</p><p>{TRANSPORTS[draft.transport].label}</p></div>
                <div><p className="text-xs text-dim">Modelo</p><p>{profile?.name ?? "Genérico"}</p></div>
                <div><p className="text-xs text-dim">Estado</p><p className={state?.status === "connected" ? "text-ok" : "text-mist"}>{state?.status === "connected" ? "Conectado" : draft.transport === "api" ? "Esperando lecturas por API" : "Listo"}</p></div>
              </div>
              {draft.transport === "api" && (
                <p className="mt-4 text-xs leading-relaxed text-mist">
                  Cree una llave con permiso <code className="text-gold-soft">readings:write</code> en Configuración. El lector o su pasarela envía
                  <code className="text-gold-soft"> POST /api/v1/readings</code> con <code className="text-gold-soft">{`{"value":"982 000123456789","deviceId":"…"}`}</code>.
                </p>
              )}
              {error && <p className="mt-4 text-sm text-bad">{error}</p>}
              <div className="mt-6 flex justify-end">
                <button onClick={save} disabled={saving || name.trim().length < 2} className="btn btn-gold disabled:opacity-40">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Vincular
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
