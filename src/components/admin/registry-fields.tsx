"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { ChevronDown, ImagePlus, Plus, Trash2 } from "lucide-react";
import type { Animal } from "@/db/schema";
import { ancestorKeys, ancestorLabels, evalRows, evalTraits, hasEvaluation, registryFlags, type Ancestor, type AncestorKey, type EvalKey, type EvalRow, type Registry, type Show } from "@/lib/registry";
import { uploadFile } from "@/lib/upload-client";
import { Field } from "./ui";

type TextKey = { [K in keyof Registry]-?: Registry[K] extends string | undefined ? K : never }[keyof Registry];

function Fold({ title, hint, open, children }: { title: string; hint: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group card p-5 md:p-6">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="eyebrow block">{title}</span>
          <span className="mt-1 block text-xs text-dim">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-mist transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-5">{children}</div>
    </details>
  );
}

/** Campos del certificado de Asocebú. Todo viaja en un solo campo oculto `asocebu` (JSON). */
export function RegistryFields({ animal, defaults, error }: { animal?: Animal; defaults?: Registry; error?: Record<string, string> }) {
  const [r, setR] = useState<Registry>(animal?.asocebu ?? defaults ?? {});
  const [busy, setBusy] = useState(false);
  const [brandError, setBrandError] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const e = (k: string) => error?.[`asocebu.${k}`];

  const input = (k: TextKey, label: string, placeholder?: string, type = "text", className?: string) => (
    <Field label={label} name={`reg-${k}`} error={e(k)} className={className}>
      <input id={`reg-${k}`} type={type} value={(r[k] as string) ?? ""} onChange={(ev) => setR({ ...r, [k]: ev.target.value })} className="field" placeholder={placeholder} />
    </Field>
  );
  const setAncestor = (k: AncestorKey, f: keyof Ancestor, v: string) =>
    setR((x) => ({ ...x, ancestors: { ...x.ancestors, [k]: { ...x.ancestors?.[k], [f]: v } } }));
  const setEval = (k: EvalKey, f: EvalRow, v: string) =>
    setR((x) => ({ ...x, evaluation: { ...x.evaluation, [k]: { ...x.evaluation?.[k], [f]: v } } }));
  const shows = r.shows ?? [];
  const setShow = (i: number, f: keyof Show, v: string) => setR((x) => ({ ...x, shows: (x.shows ?? []).map((s, j) => (j === i ? { ...s, [f]: v } : s)) }));

  const uploadBrand = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    setBrandError(undefined);
    try {
      const { url } = await uploadFile(f, { kind: "image" });
      setR((x) => ({ ...x, brandImage: url }));
    } catch (err) {
      setBrandError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ancestorRow = (k: AncestorKey) => (
    <fieldset key={k} className={k.length === 3 ? "ml-4 border-l border-line pl-4 md:ml-8" : ""}>
      <legend className="label">{ancestorLabels[k]}</legend>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1.2fr]">
        {(["name", "number", "registration"] as const).map((f) => (
          <input
            key={f}
            aria-label={`${ancestorLabels[k]}: ${{ name: "nombre", number: "número", registration: "registro" }[f]}`}
            placeholder={{ name: "Nombre", number: "Número", registration: "Registro" }[f]}
            value={r.ancestors?.[k]?.[f] ?? ""}
            onChange={(ev) => setAncestor(k, f, ev.target.value)}
            className={`field ${f === "name" ? "col-span-2 md:col-span-1" : "font-mono"}`}
          />
        ))}
      </div>
    </fieldset>
  );

  const parent = (side: "sire" | "dam") => {
    const s = side === "sire";
    const label = s ? "Padre" : "Madre";
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1fr_1.2fr]">
          <Field label={label} name={`${side}Name`} className="col-span-2 md:col-span-1"><input id={`${side}Name`} name={`${side}Name`} defaultValue={(s ? animal?.sireName : animal?.damName) ?? ""} className="field" placeholder="Nombre" /></Field>
          {input(s ? "sireNumber" : "damNumber", "Número", s ? "323/20" : "452/50")}
          <Field label="Registro" name={`${side}Registration`}><input id={`${side}Registration`} name={`${side}Registration`} defaultValue={(s ? animal?.sireRegistration : animal?.damRegistration) ?? ""} className="field font-mono" placeholder={s ? "MGY089659" : "HGY061185"} /></Field>
        </div>
        {ancestorKeys.filter((k) => k[0] === (s ? "p" : "m")).map(ancestorRow)}
      </div>
    );
  };

  return (
    <>
      <input type="hidden" name="asocebu" value={JSON.stringify(r)} />
      {error && Object.keys(error).some((k) => k.startsWith("asocebu")) && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">Revise los datos del registro Asocebú.</p>}

      <section className="card p-5 md:p-6">
        <h2 className="eyebrow">Registro Asocebú</h2>
        <p className="mt-1 mb-5 text-xs text-dim">Los mismos datos del certificado. El nombre, el registro, el color y el nacimiento se toman de arriba.</p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {input("number", "Número del animal", "723/14")}
          {input("numberPlace", "Lugar del número", "Pierna derecha")}
          {input("registeredOn", "Fecha de registro", undefined, "date")}
          <div className="grid grid-cols-2 gap-2">
            {input("animalType", "Tipo", "PU")}
            {input("code", "Sigla", "MN")}
          </div>
          {input("breeder", "Criador", "Nombre – hacienda – municipio, departamento", "text", "col-span-2")}
          {input("owner", "Propietario", "Nombre – hacienda – municipio, departamento", "text", "col-span-2")}
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-4">
          <div>
            <p className="label">Marca</p>
            <button type="button" disabled={busy} onClick={() => file.current?.click()} className="grid h-24 w-24 place-items-center overflow-hidden rounded-2xl border border-dashed border-white/20 bg-white text-xs text-ink/60" aria-label={r.brandImage ? "Cambiar imagen de la marca" : "Subir imagen de la marca"}>
              {r.brandImage ? <img src={r.brandImage} alt="Marca" className="h-full w-full object-contain p-1" /> : busy ? "Subiendo…" : <ImagePlus className="h-6 w-6" />}
            </button>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(ev) => { void uploadBrand(ev.target.files?.[0]); ev.target.value = ""; }} />
          </div>
          {input("brandPlace", "Lugar de la marca", "Anca derecha", "text", "min-w-44 flex-1")}
          {r.brandImage && <button type="button" onClick={() => setR({ ...r, brandImage: "" })} className="btn btn-ghost btn-sm">Quitar marca</button>}
          {brandError && <p className="w-full text-xs text-bad">{brandError}</p>}
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
          {(Object.keys(registryFlags) as (keyof typeof registryFlags)[]).map((k) => (
            <label key={k} className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={r[k] ?? false} onChange={(ev) => setR({ ...r, [k]: ev.target.checked })} className="h-5 w-5 accent-[#c8a15a]" /> {registryFlags[k]}
            </label>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-5">
          {input("offspring", "Hijos")}
          {r.genotyped && <>{input("genotypeLab", "Lab. genotipificado")}{input("genotypedOn", "Fecha genotipificado", undefined, "date")}</>}
          {r.genomic && <>{input("genomicLab", "Lab. genómica")}{input("genomicOn", "Fecha genómica", undefined, "date")}</>}
        </div>
      </section>

      <Fold title="Genealogía" hint="Padres, abuelos y bisabuelos con su número y registro" open>
        <div className="grid gap-10">{parent("sire")}{parent("dam")}</div>
      </Fold>

      <Fold title="Evaluación genética Asocebú" hint="Número, haciendas, diferencia y exactitud. Déjela vacía si no ha sido evaluado." open={hasEvaluation(r)}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left text-xs text-mist"><th className="pb-2 font-medium">Medida</th>{Object.values(evalRows).map((l) => <th key={l} className="pb-2 pl-2 font-medium">{l}</th>)}</tr></thead>
            <tbody>
              {(Object.keys(evalTraits) as EvalKey[]).map((k) => (
                <tr key={k}>
                  <th className="py-1 pr-2 text-left font-normal whitespace-nowrap">{evalTraits[k]}</th>
                  {(Object.keys(evalRows) as EvalRow[]).map((f) => (
                    <td key={f} className="py-1 pl-2"><input aria-label={`${evalTraits[k]}: ${evalRows[f]}`} inputMode="decimal" value={r.evaluation?.[k]?.[f] ?? ""} onChange={(ev) => setEval(k, f, ev.target.value)} className="field !min-h-11 !py-2" /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 max-w-44">{input("igt", "I.G.T.")}</div>
      </Fold>

      <Fold title="Ferias y exposiciones" hint={shows.length ? `${shows.length} resultado${shows.length > 1 ? "s" : ""}` : "Resultados y puestos obtenidos"} open={shows.length > 0}>
        <div className="space-y-4">
          {shows.map((s, i) => (
            <div key={i} className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_1.4fr_1fr_1.4fr_0.8fr_auto]">
              {([["date", "Fecha"], ["name", "Feria"], ["city", "Ciudad"], ["competition", "Competencia"], ["place", "Puesto"]] as const).map(([f, l]) => (
                <input key={f} type={f === "date" ? "date" : "text"} aria-label={`${l}, resultado ${i + 1}`} placeholder={l} value={s[f] ?? ""} onChange={(ev) => setShow(i, f, ev.target.value)} className="field" />
              ))}
              <button type="button" aria-label={`Quitar resultado ${i + 1}`} onClick={() => setR({ ...r, shows: shows.filter((_, j) => j !== i) })} className="grid min-h-12 place-items-center rounded-2xl px-3 text-mist hover:text-bad"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => setR({ ...r, shows: [...shows, {}] })} className="btn btn-ghost btn-sm"><Plus className="h-4 w-4" /> Agregar resultado</button>
        </div>
      </Fold>
    </>
  );
}
