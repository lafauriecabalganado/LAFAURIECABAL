"use client";
import { useActionState, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { saveBreedAction, type FormState } from "@/app/admin/actions";
import { uploadFile } from "@/lib/upload-client";
import { Field } from "./ui";
import { keepValues, Submit } from "./submit";
import { labels } from "@/lib/format";
import type { Breed } from "@/db/schema";

export function BreedForm({ breed }: { breed?: Breed }) {
  const [state, action] = useActionState<FormState, FormData>(saveBreedAction, {});
  const [img, setImg] = useState(breed?.imageUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [upErr, setUpErr] = useState<string | null>(null);
  const e = (k: string) => state.fields?.[k];
  return (
    <form action={action} onReset={keepValues} className="card space-y-4 p-5 md:p-6">
      {breed && <input type="hidden" name="id" value={breed.id} />}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nombre *" name="name" error={e("name")}><input id="name" name="name" defaultValue={breed?.name} className="field" required /></Field>
        <Field label="Aptitud" name="aptitude">
          <select id="aptitude" name="aptitude" defaultValue={breed?.aptitude ?? "carne"} className="field">
            {Object.entries(labels.aptitude).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Origen" name="origin"><input id="origin" name="origin" defaultValue={breed?.origin ?? ""} className="field" /></Field>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="Orden" name="sortOrder"><input id="sortOrder" name="sortOrder" inputMode="numeric" defaultValue={breed?.sortOrder ?? 0} className="field" /></Field>
          <Field label="Color" name="accent" error={e("accent")}><input id="accent" name="accent" type="color" defaultValue={breed?.accent ?? "#c8a15a"} className="field !p-1.5" /></Field>
        </div>
        <Field label="Resumen (tarjetas)" name="summary" className="md:col-span-2"><input id="summary" name="summary" defaultValue={breed?.summary ?? ""} className="field" maxLength={300} /></Field>
        <Field label="Descripción" name="description" className="md:col-span-2"><textarea id="description" name="description" defaultValue={breed?.description ?? ""} className="field" /></Field>
        <Field label="Fotografía principal" name="imageUrl" className="md:col-span-2" error={e("imageUrl")}>
          <div className="flex gap-2">
            <input id="imageUrl" name="imageUrl" value={img} onChange={(ev) => setImg(ev.target.value)} className="field" placeholder="/images/razas/… o https://…" />
            <label className="btn btn-ghost shrink-0 cursor-pointer">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Subir
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={async (ev) => {
                const f = ev.target.files?.[0];
                if (!f) return;
                setBusy(true);
                setUpErr(null);
                try {
                  setImg((await uploadFile(f, { kind: "image" })).url);
                } catch (err) {
                  setUpErr((err as Error).message);
                } finally {
                  setBusy(false);
                  ev.target.value = "";
                }
              }} />
            </label>
          </div>
          {upErr && <p className="mt-1.5 text-xs text-bad">{upErr}</p>}
        </Field>
      </div>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="featured" defaultChecked={breed?.featured} className="h-5 w-5 accent-[#c8a15a]" /> Mostrar en la galería del inicio</label>
      {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex justify-end"><Submit>{breed ? "Guardar" : "Crear raza"}</Submit></div>
    </form>
  );
}
