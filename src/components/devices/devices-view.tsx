"use client";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { Camera, Check, Loader2, Plug, PlugZap, Plus, Radio, ScanLine, Send, Unplug } from "lucide-react";
import { deleteDeviceAction, deleteReadingAction, renameDeviceAction } from "@/app/admin/actions";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { KINDS, TRANSPORTS, profileById, type Transport } from "@/lib/devices/profiles";
import { unsupportedReason } from "@/lib/devices/transports";
import { formatDateTime } from "@/lib/format";
import { formatEid } from "@/lib/devices/parse";
import { useDevices, type HubDevice } from "./hub";
import { kindIcon } from "./kind-icon";
import { PairWizard, transportIcon } from "./pair-wizard";

type Logged = { id: string; kind: string; value: string; source: string; createdAt: Date; device: string | null; animalName: string | null; animalId: string | null };

const TECH: Transport[] = ["ble", "bt_serial", "usb_serial", "hid", "camera", "nfc", "api"];

export function DevicesView({ readings, canManage, canDelete }: { readings: Logged[]; canManage: boolean; canDelete: boolean }) {
  const hub = useDevices();
  const [wizard, setWizard] = useState(false);
  const [test, setTest] = useState("");

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <section className="card relative overflow-hidden p-6 md:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(200_161_90_/_0.22),transparent_65%)]" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="eyebrow">Lectores y sensores</p>
            <h1 className="font-display mt-2 text-4xl leading-tight md:text-5xl">Dispositivos</h1>
            <p className="mt-3 text-sm leading-relaxed text-mist">
              Vincule bastones lectores de chips (ISO 11784/11785), pistolas de códigos, básculas y NFC por Bluetooth, USB o modo teclado.
              Cada lectura identifica al bovino al instante y queda registrada.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => hub.openCamera()} className="btn btn-ghost"><Camera className="h-4 w-4" /> Escanear con cámara</button>
            {canManage && (
              <button onClick={() => setWizard(true)} className="btn btn-gold shine"><Plus className="h-4 w-4" /> Vincular dispositivo</button>
            )}
          </div>
        </div>

        {/* Compatibilidad de este navegador */}
        <div className="relative mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {TECH.map((t) => {
            const Icon = transportIcon[t];
            const ok = hub.support[t];
            return (
              <div key={t} title={ok ? TRANSPORTS[t].hint : unsupportedReason[t]} className={clsx("rounded-2xl border p-3", ok ? "border-line bg-white/[0.03]" : "border-dashed border-line opacity-55")}>
                <div className="flex items-center justify-between">
                  <Icon className={clsx("h-[18px] w-[18px]", ok ? "text-gold" : "text-dim")} />
                  <span className={clsx("h-1.5 w-1.5 rounded-full", ok ? "bg-ok shadow-[0_0_8px_var(--color-ok)]" : "bg-dim")} />
                </div>
                <p className="mt-3 text-xs font-medium">{TRANSPORTS[t].short}</p>
                <p className="text-[0.65rem] text-dim">{ok ? "Disponible aquí" : "No en este equipo"}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dispositivos vinculados */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="eyebrow">Vinculados ({hub.devices.length})</h2>
          {hub.connected > 0 && <span className="chip !border-ok/30 !text-ok"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> {hub.connected} conectado{hub.connected === 1 ? "" : "s"}</span>}
        </div>
        {hub.devices.length === 0 ? (
          <div className="card grid place-items-center gap-3 p-10 text-center">
            <span className="gold-squircle radar grid h-16 w-16 place-items-center rounded-[20px]"><ScanLine className="h-7 w-7" /></span>
            <p className="font-medium">Aún no hay dispositivos vinculados</p>
            <p className="max-w-sm text-sm text-mist">Los lectores en modo teclado ya funcionan sin vincular: haga una lectura en cualquier pantalla del CRM.</p>
            {canManage && <button onClick={() => setWizard(true)} className="btn btn-gold btn-sm mt-2"><Plus className="h-4 w-4" /> Vincular el primero</button>}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {hub.devices.map((d) => <DeviceCard key={d.id} d={d} canManage={canManage} />)}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Lecturas */}
        <section className="card p-5 md:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="eyebrow">Lecturas recientes</h2>
            <span className="flex items-center gap-1.5 text-xs text-mist"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" /> En vivo</span>
          </div>
          <ul className="divide-y divide-line">
            {hub.feed.map((f) => (
              <li key={f.key} className="slide-up flex items-center gap-3 py-3">
                <ReadingIcon kind={f.reading.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-sm">{f.reading.display}</span>
                  <span className="block text-xs text-dim">{f.device} · ahora</span>
                </span>
                {f.pending ? <Loader2 className="h-4 w-4 animate-spin text-mist" /> : <AnimalLink id={f.animal?.id} name={f.animal?.name} />}
              </li>
            ))}
            {readings.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <ReadingIcon kind={r.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-sm">{r.kind === "eid" ? formatEid(r.value) : r.value}</span>
                  <span className="block text-xs text-dim">{r.device ?? (r.source === "api" ? "API" : "Manual")} · {formatDateTime(r.createdAt)}</span>
                </span>
                <AnimalLink id={r.animalId} name={r.animalName} />
                {canDelete && <DeleteButton compact action={deleteReadingAction} id={r.id} name="esta lectura" detail="Se borra solo la lectura; el bovino no cambia." />}
              </li>
            ))}
            {!hub.feed.length && !readings.length && <li className="py-6 text-center text-sm text-mist">Sin lecturas todavía.</li>}
          </ul>
        </section>

        {/* Prueba y ayuda */}
        <section className="space-y-4">
          <div className="card p-5 md:p-6">
            <h2 className="eyebrow mb-3">Probar sin equipo</h2>
            <p className="mb-3 text-sm text-mist">Escriba o pegue un chip (15 dígitos) o un código para ver cómo responde el CRM.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (test.trim()) hub.inject(test);
                setTest("");
              }}
              className="flex gap-2"
            >
              <input value={test} onChange={(e) => setTest(e.target.value)} placeholder="982 000123456789" className="field flex-1 font-mono" />
              <button className="btn btn-gold" aria-label="Enviar lectura"><Send className="h-4 w-4" /></button>
            </form>
          </div>
          <div className="card p-5 text-sm leading-relaxed text-mist md:p-6">
            <h2 className="eyebrow mb-3">Cómo funciona</h2>
            <ul className="space-y-2.5">
              <li><b className="text-ivory">Chips ISO 11784/11785</b> (FDX-B, HDX): 15 dígitos, país + número. Colombia es 170; los de fábrica empiezan por 9xx.</li>
              <li><b className="text-ivory">Bluetooth clásico y USB</b> funcionan en Chrome o Edge de computador. Empareje primero el bastón en el sistema.</li>
              <li><b className="text-ivory">Bluetooth LE y NFC</b> funcionan en Chrome de computador y Android.</li>
              <li><b className="text-ivory">iPhone y iPad:</b> ponga el lector en modo teclado (HID) o use la cámara.</li>
              <li><b className="text-ivory">Antenas de manga</b> y lectores fijos pueden enviar lecturas por la <Link href="/desarrolladores" className="text-gold underline">API</Link> con permiso <code>readings:write</code>.</li>
            </ul>
          </div>
        </section>
      </div>

      {wizard && <PairWizard onClose={() => setWizard(false)} />}
    </div>
  );
}

function DeviceCard({ d, canManage }: { d: HubDevice; canManage: boolean }) {
  const hub = useDevices();
  const s = hub.states[d.id];
  const Icon = kindIcon[d.kind] ?? Radio;
  const TIcon = transportIcon[d.transport];
  const linkable = d.transport === "ble" || d.transport.endsWith("serial") || d.transport === "nfc";
  const always = d.transport === "hid" || d.transport === "api";
  const status = s?.status === "connected" || always ? "on" : s?.status === "connecting" ? "wait" : s?.status === "error" ? "err" : "off";
  const profile = profileById(d.profile);

  return (
    <article className={clsx("card relative overflow-hidden p-5 transition-colors", status === "on" && "border-ok/25")}>
      {status === "on" && <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(60%_100%_at_20%_0%,rgb(127_182_133_/_0.12),transparent)]" />}
      <div className="relative flex items-start gap-4">
        <span className={clsx("relative grid h-14 w-14 shrink-0 place-items-center rounded-[18px]", status === "on" ? "gold-squircle shine" : "bg-white/5 text-mist")}>
          <Icon className="h-6 w-6" strokeWidth={1.8} />
          <span className={clsx("absolute -right-1 -bottom-1 h-4 w-4 rounded-full border-[3px] border-coal", status === "on" ? "bg-ok" : status === "wait" ? "animate-pulse bg-warn" : status === "err" ? "bg-bad" : "bg-dim")} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{d.name}</p>
          <p className="truncate text-xs text-mist">{profile ? `${profile.brand} · ${profile.name}` : KINDS[d.kind]?.label}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-dim">
            <TIcon className="h-3.5 w-3.5" /> {TRANSPORTS[d.transport]?.label}
          </p>
        </div>
      </div>
      <p className={clsx("relative mt-4 text-xs", status === "err" ? "text-bad" : status === "on" ? "text-ok" : "text-mist")}>
        {status === "on"
          ? always
            ? d.transport === "hid" ? "Escuchando: lea en cualquier pantalla" : "Recibe lecturas por la API"
            : `Conectado · ${s?.label ?? ""}`
          : status === "wait"
            ? "Conectando…"
            : status === "err"
              ? s?.error
              : d.transport === "camera"
                ? "Listo para escanear"
                : !hub.support[d.transport]
                  ? unsupportedReason[d.transport]
                  : "Desconectado"}
      </p>
      <div className="relative mt-4 flex flex-wrap gap-2">
        {linkable && (status === "on" ? (
          <button onClick={() => void hub.disconnect(d.id)} className="btn btn-ghost btn-sm"><Unplug className="h-3.5 w-3.5" /> Desconectar</button>
        ) : (
          <button onClick={() => void hub.connect(d)} disabled={!hub.support[d.transport] || status === "wait"} className="btn btn-gold btn-sm disabled:opacity-40">
            {status === "err" ? <PlugZap className="h-3.5 w-3.5" /> : <Plug className="h-3.5 w-3.5" />} {status === "err" ? "Reconectar" : "Conectar"}
          </button>
        ))}
        {d.transport === "camera" && <button onClick={() => hub.openCamera()} className="btn btn-gold btn-sm"><Camera className="h-3.5 w-3.5" /> Escanear</button>}
        {d.transport === "api" && (
          <button onClick={() => void navigator.clipboard?.writeText(d.id)} className="btn btn-ghost btn-sm"><Check className="h-3.5 w-3.5" /> Copiar ID</button>
        )}
        {canManage && (
          <>
            <FormDialog action={renameDeviceAction} id={d.id} title="Editar dispositivo" name={d.name}>
              <label className="block"><span className="label">Nombre</span><input name="name" defaultValue={d.name} className="field" required maxLength={80} /></label>
              <p className="text-xs leading-relaxed text-mist">Para cambiar el tipo de conexión, bórrelo y vincúlelo de nuevo.</p>
            </FormDialog>
            <DeleteButton action={deleteDeviceAction} id={d.id} name={d.name} before={() => hub.disconnect(d.id)} detail="Se desvincula de este CRM. Sus lecturas se conservan." />
          </>
        )}
      </div>
    </article>
  );
}

function ReadingIcon({ kind }: { kind: string }) {
  const Icon = kind === "eid" ? Radio : kind === "weight" ? kindIcon.scale : kindIcon.barcode;
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/5 text-gold"><Icon className="h-4 w-4" /></span>;
}

function AnimalLink({ id, name }: { id?: string | null; name?: string | null }) {
  return id ? (
    <Link href={`/admin/bovinos/${id}`} className="chip !border-gold/30 !text-gold-soft hover:!border-gold">{name}</Link>
  ) : (
    <span className="chip text-dim">Sin registrar</span>
  );
}
