"use client";
import { useActionState } from "react";
import { saveAnimalAction, type FormState } from "@/app/admin/actions";
import { MediaGallery } from "./media-gallery";
import { Field } from "./ui";
import { ScanField } from "@/components/devices/scan-field";
import { formatEid } from "@/lib/devices/parse";
import { Submit } from "./submit";
import { depLabels, labels } from "@/lib/format";
import type { Animal, Breed } from "@/db/schema";

export function AnimalForm({
  breeds,
  animal,
  defaultType,
  defaultEid,
  defaultTrace,
}: {
  breeds: Pick<Breed, "id" | "name">[];
  animal?: Animal;
  defaultType?: Animal["productType"];
  defaultEid?: string;
  defaultTrace?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveAnimalAction, {});
  const e = (k: string) => state.fields?.[k];

  return (
    <form action={action} className="space-y-5">
      {animal && <input type="hidden" name="id" value={animal.id} />}

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Identificación</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre *" name="name" error={e("name")}>
            <input id="name" name="name" defaultValue={animal?.name} className="field" required />
          </Field>
          <Field label="Raza *" name="breedId" error={e("breedId")}>
            <select id="breedId" name="breedId" defaultValue={animal?.breedId ?? ""} className="field" required>
              <option value="" disabled>Seleccione…</option>
              {breeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="Tipo de producto" name="productType">
            <select id="productType" name="productType" defaultValue={animal?.productType ?? defaultType ?? "ejemplar"} className="field">
              {Object.entries(labels.productType).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Sexo" name="sex">
              <select id="sex" name="sex" defaultValue={animal?.sex ?? "macho"} className="field">
                {Object.entries(labels.sex).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Categoría" name="category">
              <select id="category" name="category" defaultValue={animal?.category ?? "toro"} className="field">
                {Object.entries(labels.category).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Chip electrónico (EID · ISO 11784)" name="eid" error={e("eid")}>
            <ScanField name="eid" kind="rfid" defaultValue={animal?.eid ? formatEid(animal.eid) : defaultEid ? formatEid(defaultEid) : ""} placeholder="170 000 123456789" inputMode="numeric" camera={false} transform={formatEid} />
          </Field>
          <Field label="Identificación ICA / SINIGAN" name="traceId">
            <ScanField name="traceId" kind="barcode" defaultValue={animal?.traceId ?? defaultTrace ?? ""} placeholder="Chapeta visual o código" />
          </Field>
          <Field label="N.º de registro genealógico" name="registration" error={e("registration")}>
            <ScanField name="registration" kind="barcode" defaultValue={animal?.registration ?? ""} placeholder="p. ej. Asocebú 123456" />
          </Field>
          <Field label="Fecha de nacimiento" name="birthDate" error={e("birthDate")}>
            <input id="birthDate" type="date" name="birthDate" defaultValue={animal?.birthDate ?? ""} className="field" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Peso (kg)" name="weightKg" error={e("weightKg")}>
              <ScanField name="weightKg" kind="scale" inputMode="decimal" defaultValue={animal?.weightKg ?? ""} />
            </Field>
            <Field label="Color" name="color">
              <input id="color" name="color" defaultValue={animal?.color ?? ""} className="field" />
            </Field>
          </div>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Pedigrí</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Padre" name="sireName"><input id="sireName" name="sireName" defaultValue={animal?.sireName ?? ""} className="field" /></Field>
          <Field label="Registro del padre" name="sireRegistration"><input id="sireRegistration" name="sireRegistration" defaultValue={animal?.sireRegistration ?? ""} className="field font-mono" /></Field>
          <Field label="Madre" name="damName"><input id="damName" name="damName" defaultValue={animal?.damName ?? ""} className="field" /></Field>
          <Field label="Registro de la madre" name="damRegistration"><input id="damRegistration" name="damRegistration" defaultValue={animal?.damRegistration ?? ""} className="field font-mono" /></Field>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-1">DEP · Diferencias esperadas de progenie</h2>
        <p className="mb-5 text-xs text-dim">Deje en blanco los valores no evaluados.</p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Object.entries(depLabels).map(([k, v]) => (
            <Field key={k} label={`${v.label} (${v.unit})`} name={`dep.${k}`} error={e(`dep.${k}`)}>
              <input id={`dep.${k}`} name={`dep.${k}`} inputMode="decimal" defaultValue={(animal?.dep as Record<string, number>)?.[k] ?? ""} className="field" />
            </Field>
          ))}
          <Field label="Precisión (0–1)" name="dep.precision">
            <input id="dep.precision" name="dep.precision" inputMode="decimal" defaultValue={animal?.dep?.precision ?? ""} className="field" />
          </Field>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow mb-5">Comercial</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Estado" name="status">
            <select id="status" name="status" defaultValue={animal?.status ?? "disponible"} className="field">
              {Object.entries(labels.status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Precio (COP) — vacío = «Consultar»" name="priceCop" error={e("priceCop")}>
            <input id="priceCop" name="priceCop" inputMode="numeric" defaultValue={animal?.priceCop ?? ""} className="field" />
          </Field>
          <Field label="Unidades (pajillas, embriones, lote)" name="units" error={e("units")}>
            <input id="units" name="units" inputMode="numeric" defaultValue={animal?.units ?? ""} className="field" />
          </Field>
          <Field label="Ubicación" name="location" className="md:col-span-3">
            <input id="location" name="location" defaultValue={animal?.location ?? ""} className="field" placeholder="Finca, municipio, departamento" />
          </Field>
          <Field label="Descripción" name="description" className="md:col-span-3">
            <textarea id="description" name="description" defaultValue={animal?.description ?? ""} className="field" />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-6">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="published" defaultChecked={animal?.published ?? true} className="h-5 w-5 accent-[#c8a15a]" /> Publicado en la web
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="featured" defaultChecked={animal?.featured ?? false} className="h-5 w-5 accent-[#c8a15a]" /> Destacado en inicio
          </label>
        </div>
      </section>

      <MediaGallery photos={animal?.photos ?? []} videos={animal?.videos ?? []} />

      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="sticky bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] z-10 flex justify-end lg:bottom-6">
        <Submit className="btn-gold shadow-2xl shadow-black">{animal ? "Guardar cambios" : "Registrar bovino"}</Submit>
      </div>
    </form>
  );
}
