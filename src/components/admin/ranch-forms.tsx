"use client";
/** Formularios de sanidad, laboratorio y banco genético. */
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import clsx from "clsx";
import { Check, Search, X } from "lucide-react";
import type { FormState } from "@/app/admin/actions";
import { addEventsAction, saveJobAction } from "@/app/admin/ranch-actions";
import { ScanField } from "@/components/devices/scan-field";
import type { AnimalEvent, LabJob, LabTransfer, Lot, Tank } from "@/db/schema";
import { eventKinds, examResults, type EventKind } from "@/lib/herd";
import { jobKinds, jobStatuses, lotKinds, moveReasons, transferResults, type JobKind, type LotKind, type MoveReason, type TransferResult } from "@/lib/lab";
import type { BankOptions } from "@/server/bank";
import type { HerdAnimal } from "@/server/herd";
import { keepValues, Submit } from "./submit";
import { Field } from "./ui";

const Options = ({ of }: { of: Record<string, string> }) => <>{Object.entries(of).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;
const Problem = ({ state }: { state: FormState }) => (state.error ? <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p> : null);
const examples: Record<EventKind, string> = { peso: "", vacuna: "p. ej. Aftosa", desparasitacion: "p. ej. Ivermectina 1 %", tratamiento: "Medicamento y dosis", examen: "p. ej. Brucelosis", otro: "p. ej. Corte de cascos" };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/* ─────────────── Sanidad y pesajes ─────────────── */

/** Lo que cambia según qué se anota. Lo usan el formulario nuevo y la ventana de editar. */
function EventFields({ kind, event, errors = {} }: { kind: EventKind; event?: AnimalEvent; errors?: Record<string, string> }) {
  return (
    <>
      {kind !== "peso" && <Field label={kind === "examen" ? "Qué se examinó" : "Qué se aplicó o se hizo"} name="detail" error={errors.detail}><input id="detail" name="detail" defaultValue={event?.detail ?? ""} maxLength={160} placeholder={examples[kind]} className="field" /></Field>}
      {kind === "examen" && <Field label="Resultado" name="result"><select id="result" name="result" defaultValue={event?.result ?? "pendiente"} className="field"><Options of={examResults} /></select></Field>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={kind === "peso" ? "Próximo pesaje (opcional)" : "Repetir el (opcional)"} name="nextDate" error={errors.nextDate}><input id="nextDate" type="date" name="nextDate" defaultValue={event?.nextDate ?? ""} className="field" /></Field>
        {kind !== "peso" && kind !== "examen" && <Field label="En retiro hasta (opcional)" name="withdrawalUntil" error={errors.withdrawalUntil}><input id="withdrawalUntil" type="date" name="withdrawalUntil" defaultValue={event?.withdrawalUntil ?? ""} className="field" /></Field>}
      </div>
      <Field label="Nota (opcional)" name="notes"><textarea id="notes" name="notes" defaultValue={event?.notes ?? ""} maxLength={1000} className="field !min-h-20" /></Field>
    </>
  );
}

export function EventEditFields({ event, today }: { event: AnimalEvent; today: string }) {
  const [kind, setKind] = useState<EventKind>(event.kind);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Qué fue" name="kind"><select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as EventKind)} className="field"><Options of={eventKinds} /></select></Field>
        <Field label="Fecha" name="date"><input id="date" type="date" name="date" required max={today} defaultValue={event.date} className="field" /></Field>
      </div>
      {kind === "peso" && <Field label="Peso (kg)" name="weightKg"><input id="weightKg" name="weightKg" inputMode="decimal" defaultValue={event.weightKg?.replace(".", ",") ?? ""} className="field" /></Field>}
      <EventFields kind={kind} event={event} />
    </>
  );
}

export function EventForm({ animals, today, animalId, start = "vacuna" }: { animals: HerdAnimal[]; today: string; animalId?: string; start?: EventKind }) {
  const [state, action] = useActionState<FormState, FormData>(addEventsAction, {});
  const [kind, setKind] = useState<EventKind>(start);
  const [picked, setPicked] = useState<string[]>(animalId && animals.some((a) => a.id === animalId) ? [animalId] : []);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [breed, setBreed] = useState("");
  const breeds = useMemo(() => [...new Set(animals.map((a) => a.breed))].sort((a, b) => a.localeCompare(b, "es")), [animals]);
  const shown = useMemo(() => animals.filter((a) => (!breed || a.breed === breed) && plain(`${a.name} ${a.code ?? ""}`).includes(plain(q.trim()))), [animals, breed, q]);
  const all = shown.length > 0 && shown.every((a) => picked.includes(a.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const e = state.fields ?? {};
  const chosen = animals.filter((a) => picked.includes(a.id));

  return (
    <form action={action} onReset={keepValues} className="grid items-start gap-4 lg:grid-cols-2">
      <input type="hidden" name="animals" value={JSON.stringify(picked.map((id) => ({ id, weightKg: kind === "peso" ? (weights[id] ?? "") : null })))} />
      <section className="card space-y-4 p-5 md:p-6">
        <fieldset>
          <legend className="label">Qué va a anotar</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(Object.keys(eventKinds) as EventKind[]).map((k) => (
              <label key={k} className={clsx("flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-gold", kind === k ? "border-gold/60 bg-gold/15 text-ivory" : "border-line bg-white/[0.03] text-mist hover:text-ivory")}>
                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />{eventKinds[k]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Fecha" name="date" error={e.date}><input id="date" type="date" name="date" required max={today} defaultValue={today} className="field" /></Field>
        <EventFields kind={kind} errors={e} />
      </section>

      <section className="card p-5 md:p-6">
        <div className="mb-4 flex items-baseline justify-between gap-3"><h2 className="font-semibold">A cuáles animales</h2><span aria-live="polite" className="text-sm text-gold tabular-nums">{picked.length === 1 ? "1 elegido" : `${picked.length} elegidos`}</span></div>
        {!animals.length ? <p className="text-sm leading-relaxed text-mist">Aún no hay ejemplares registrados. <Link href="/admin/bovinos/nuevo?tipo=ejemplar" className="text-gold underline">Registre el primero</Link>.</p> : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="relative col-span-2 sm:col-span-1"><span className="sr-only">Buscar animal</span><Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" /><input value={q} onChange={(ev) => setQ(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Enter") ev.preventDefault(); }} placeholder="Nombre o registro" className="field !pl-11" /></label>
              <label className="col-span-2 sm:col-span-1"><span className="sr-only">Raza</span><select value={breed} onChange={(ev) => setBreed(ev.target.value)} className="field"><option value="">Todas las razas</option>{breeds.map((b) => <option key={b}>{b}</option>)}</select></label>
            </div>
            <button type="button" disabled={!shown.length} onClick={() => setPicked((p) => (all ? p.filter((id) => !shown.some((a) => a.id === id)) : [...new Set([...p, ...shown.map((a) => a.id)])]))} className="mt-2 min-h-11 text-sm text-gold disabled:text-dim">{all ? "Quitar" : "Elegir"} {shown.length === 1 ? "el que se ve" : `los ${shown.length} que se ven`}</button>
            <ul className="max-h-72 divide-y divide-line overflow-y-auto overscroll-contain border-y border-line">
              {shown.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <li key={a.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5 pr-1">
                      <input type="checkbox" checked={on} onChange={() => toggle(a.id)} className="peer sr-only" />
                      <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-lg border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-gold", on ? "border-gold bg-gold text-ink" : "border-white/25 text-transparent")}><Check className="h-4 w-4" strokeWidth={3} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm">{a.name}</span><span className="block truncate text-xs text-mist">{[a.breed, a.code].filter(Boolean).join(" · ")}</span></span>
                    </label>
                  </li>
                );
              })}
              {!shown.length && <li className="py-6 text-center text-sm text-mist">Ningún animal coincide.</li>}
            </ul>
          </>
        )}
        {kind === "peso" && chosen.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-sm font-semibold">Peso de cada uno (kg)</h3>
            <ul className="space-y-2">
              {chosen.map((a) => (
                <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-2" onInput={(ev) => { const v = (ev.target as HTMLInputElement).value; setWeights((w) => ({ ...w, [a.id]: v })); }}>
                  <span className="truncate text-sm">{a.name}</span>
                  <ScanField name={`peso-${a.id}`} kind="scale" inputMode="decimal" placeholder="kg" defaultValue={weights[a.id] ?? ""} />
                  <button type="button" onClick={() => toggle(a.id)} aria-label={`Quitar ${a.name}`} className="grid h-11 w-9 place-items-center text-mist hover:text-ivory"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(e.animals || Object.keys(e).some((k) => k.startsWith("animals"))) && <p role="alert" className="mt-3 text-sm text-bad">{e.animals ?? Object.entries(e).find(([k]) => k.startsWith("animals"))?.[1]}</p>}
      </section>
      <div className="space-y-3 lg:col-span-2">
        <Problem state={state} />
        <div className="flex justify-end gap-2"><Link href="/admin/sanidad" className="btn btn-ghost">Cancelar</Link><Submit>Guardar{picked.length > 1 ? ` en ${picked.length} animales` : ""}</Submit></div>
      </div>
    </form>
  );
}

/* ─────────────── Laboratorio ─────────────── */

type Pick = { id: string; name: string; code?: string | null };

/** Un animal de la casa, o el nombre de uno de afuera. */
function AnimalOrName({ base, label, options, id, name, error }: { base: "donor" | "sire"; label: string; options: Pick[]; id?: string | null; name?: string | null; error?: string }) {
  const known = id && options.some((o) => o.id === id);
  const [v, setV] = useState(known ? id : name || !options.length ? "otro" : "");
  return (
    <Field label={label} name={`${base}Pick`} error={error}>
      {options.length > 0 && (
        <select id={`${base}Pick`} value={v} onChange={(e) => setV(e.target.value)} className="field">
          <option value="">Elegir…</option>
          <option value="otro">Otro: escribir el nombre</option>
          <optgroup label="De la casa">{options.map((o) => <option key={o.id} value={o.id}>{o.name}{o.code ? ` · ${o.code}` : ""}</option>)}</optgroup>
        </select>
      )}
      <input type="hidden" name={`${base}Id`} value={v === "otro" ? "" : v} />
      {v === "otro" && <input name={`${base}Name`} defaultValue={known ? "" : (name ?? "")} maxLength={120} aria-label={`Nombre: ${label.toLowerCase()}`} placeholder="Nombre y registro" className={clsx("field", options.length > 0 && "mt-2")} />}
    </Field>
  );
}

const Num = ({ name, label, value, error }: { name: string; label: string; value?: number | null; error?: string }) => (
  <Field label={label} name={name} error={error}><input id={name} name={name} type="number" inputMode="numeric" min={0} step={1} defaultValue={value ?? ""} className="field tabular-nums" /></Field>
);

export function JobForm({ job, options, today }: { job?: LabJob; options: { females: Pick[]; males: Pick[]; clients: Pick[] }; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveJobAction, {});
  const [kind, setKind] = useState<JobKind>(job?.kind ?? "pive");
  const e = state.fields ?? {};
  return (
    <form action={action} onReset={keepValues} className="card max-w-3xl space-y-5 p-5 md:p-7">
      {job && <input type="hidden" name="id" value={job.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo de trabajo" name="kind" error={e.kind} className="sm:col-span-2"><select id="kind" name="kind" value={kind} onChange={(ev) => setKind(ev.target.value as JobKind)} className="field"><Options of={jobKinds} /></select></Field>
        <Field label="Fecha" name="date" error={e.date}><input id="date" type="date" name="date" required defaultValue={job?.date ?? today} className="field" /></Field>
        <Field label="Estado" name="status" error={e.status}><select id="status" name="status" defaultValue={job?.status ?? "programado"} className="field"><Options of={jobStatuses} /></select></Field>
        <AnimalOrName base="donor" label={kind === "pive" ? "Donadora" : "Donadora (opcional)"} options={options.females} id={job?.donorId} name={job?.donorName} error={e.donorName} />
        <AnimalOrName base="sire" label="Toro (opcional)" options={options.males} id={job?.sireId} name={job?.sireName} error={e.sireName} />
        <Field label="Para quién es" name="clientId" error={e.clientId} className="sm:col-span-2"><select id="clientId" name="clientId" defaultValue={job?.clientId ?? ""} className="field"><option value="">Para nosotros</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      </div>
      {kind !== "transferencia" && (
        <fieldset>
          <legend className="font-semibold">Resultados</legend>
          <p className="mt-1 mb-3 text-sm text-mist">Déjelos vacíos si aún no los tiene. Los puede completar después.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {kind === "pive" && <><Num name="oocytes" label="Ovocitos" value={job?.oocytes} error={e.oocytes} /><Num name="viable" label="Viables" value={job?.viable} error={e.viable} /><Num name="embryos" label="Embriones" value={job?.embryos} error={e.embryos} /></>}
            <Num name="frozen" label="Congelados" value={job?.frozen} error={e.frozen} />
          </div>
        </fieldset>
      )}
      {!job && kind !== "congelacion" && <p className="text-sm text-mist">Al guardar podrá anotar cada receptora y si quedó preñada.</p>}
      <Field label="Nota (opcional)" name="notes" error={e.notes}><textarea id="notes" name="notes" defaultValue={job?.notes ?? ""} maxLength={2000} className="field" /></Field>
      <Problem state={state} />
      <div className="flex justify-end gap-2"><Link href={job ? `/admin/laboratorio/${job.id}` : "/admin/laboratorio"} className="btn btn-ghost">Cancelar</Link><Submit>Guardar</Submit></div>
    </form>
  );
}

export function TransferFields({ jobId, transfer, today }: { jobId: string; transfer?: LabTransfer; today: string }) {
  const [result, setResult] = useState<TransferResult>(transfer?.result ?? "por_confirmar");
  return (
    <>
      <input type="hidden" name="jobId" value={jobId} />
      <Field label="Receptora" name="recipient"><input id="recipient" name="recipient" required maxLength={120} defaultValue={transfer?.recipient ?? ""} placeholder="Número o nombre" className="field" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha de la transferencia" name="date"><input id="date" type="date" name="date" required defaultValue={transfer?.date ?? today} className="field" /></Field>
        <Field label="Confirmar preñez el" name="checkDate"><input id="checkDate" type="date" name="checkDate" defaultValue={transfer?.checkDate ?? ""} className="field" /></Field>
        <Field label="Resultado" name="result"><select id="result" name="result" value={result} onChange={(e) => setResult(e.target.value as TransferResult)} className="field"><Options of={transferResults} /></select></Field>
        {result === "prenada" && <Field label="Parto probable" name="dueDate"><input id="dueDate" type="date" name="dueDate" defaultValue={transfer?.dueDate ?? ""} className="field" /></Field>}
      </div>
      <Field label="Nota (opcional)" name="notes"><input id="notes" name="notes" maxLength={500} defaultValue={transfer?.notes ?? ""} className="field" /></Field>
    </>
  );
}

/* ─────────────── Banco genético ─────────────── */

export function TankFields({ tank }: { tank?: Tank }) {
  return (
    <>
      <Field label="Nombre del termo" name="name"><input id="name" name="name" required maxLength={80} defaultValue={tank?.name ?? ""} placeholder="p. ej. Termo 1" className="field" /></Field>
      <Field label="Dónde está (opcional)" name="location"><input id="location" name="location" maxLength={120} defaultValue={tank?.location ?? ""} className="field" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Última recarga de nitrógeno" name="lastFill"><input id="lastFill" type="date" name="lastFill" defaultValue={tank?.lastFill ?? ""} className="field" /></Field>
        <Field label="Próxima recarga" name="nextFill"><input id="nextFill" type="date" name="nextFill" defaultValue={tank?.nextFill ?? ""} className="field" /></Field>
      </div>
      <p className="text-xs leading-relaxed text-mist">La próxima recarga le aparece en la Agenda.</p>
      <Field label="Nota (opcional)" name="notes"><input id="notes" name="notes" maxLength={500} defaultValue={tank?.notes ?? ""} className="field" /></Field>
    </>
  );
}

export type LotStart = { kind?: LotKind; label?: string; units?: number | null; jobId?: string; clientId?: string | null; tankId?: string };
export function LotFields({ lot, options, start = {} }: { lot?: Lot; options: BankOptions; start?: LotStart }) {
  const [kind, setKind] = useState<LotKind>(lot?.kind ?? start.kind ?? "pajilla");
  const products = options.products.filter((p) => p.type === kind);
  return (
    <>
      {start.jobId && <input type="hidden" name="jobId" value={start.jobId} />}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Qué guarda" name="kind"><select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as LotKind)} className="field"><Options of={lotKinds} /></select></Field>
        {!lot && <Field label="Cuántas" name="units"><input id="units" name="units" type="number" inputMode="numeric" min={1} step={1} required defaultValue={start.units || ""} className="field tabular-nums" /></Field>}
      </div>
      <Field label={kind === "pajilla" ? "De qué toro" : "De qué cruce"} name="label"><input id="label" name="label" required maxLength={160} defaultValue={lot?.label ?? start.label ?? ""} placeholder={kind === "pajilla" ? "Nombre y registro del toro" : "Donadora × toro"} className="field" /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Termo" name="tankId" className="col-span-2"><select id="tankId" name="tankId" required defaultValue={lot?.tankId ?? start.tankId ?? (options.tanks.length === 1 ? options.tanks[0].id : "")} className="field"><option value="" disabled>Elegir…</option>{options.tanks.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></Field>
        <Field label="Canastilla" name="canister"><input id="canister" name="canister" maxLength={20} defaultValue={lot?.canister ?? ""} className="field" /></Field>
        <Field label="Bastón o color" name="cane"><input id="cane" name="cane" maxLength={20} defaultValue={lot?.cane ?? ""} className="field" /></Field>
      </div>
      <Field label="De quién es" name="clientId"><select id="clientId" name="clientId" defaultValue={lot?.clientId ?? start.clientId ?? ""} className="field"><option value="">Nuestro</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      {products.length > 0 && (
        <Field label="Producto en la página (opcional)" name="animalId">
          <select key={kind} id="animalId" name="animalId" defaultValue={lot?.animalId ?? ""} className="field"><option value="">Ninguno</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <p className="mt-1.5 text-xs leading-relaxed text-mist">Si lo elige, el banco le avisa cuando la cantidad de la página no coincida con la del termo.</p>
        </Field>
      )}
      <Field label="Nota (opcional)" name="notes"><input id="notes" name="notes" maxLength={500} defaultValue={lot?.notes ?? ""} className="field" /></Field>
    </>
  );
}

export function MoveFields({ lot, today }: { lot: { id: string; units: number }; today: string }) {
  const [reason, setReason] = useState<MoveReason>("uso");
  return (
    <>
      <input type="hidden" name="lotId" value={lot.id} />
      <p className="text-sm text-mist">Hoy figuran <span className="font-semibold text-ivory tabular-nums">{lot.units}</span> en el termo.</p>
      <Field label="Qué pasó" name="reason"><select id="reason" name="reason" value={reason} onChange={(e) => setReason(e.target.value as MoveReason)} className="field"><Options of={Object.fromEntries(Object.entries(moveReasons).map(([k, r]) => [k, r.label]))} /></select></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={reason === "ajuste" ? "Cuántas contó" : "Cuántas"} name="units"><input id="units" name="units" type="number" inputMode="numeric" min={reason === "ajuste" ? 0 : 1} max={moveReasons[reason].sign < 0 ? lot.units : undefined} step={1} required className="field tabular-nums" /></Field>
        <Field label="Fecha" name="date"><input id="date" type="date" name="date" required max={today} defaultValue={today} className="field" /></Field>
      </div>
      <Field label="Nota (opcional)" name="note"><input id="note" name="note" maxLength={200} placeholder="Para qué vaca, quién las recibió…" className="field" /></Field>
    </>
  );
}
