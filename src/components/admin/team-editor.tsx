"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import type { SiteContent } from "@/lib/site-content";
import { uploadFile } from "@/lib/upload-client";

type Member = SiteContent["team"][number];

/** Personas del equipo que se muestran en /servicios. Viajan en un campo oculto `team` (JSON). */
export function TeamEditor({ team, errors }: { team: Member[]; errors?: Record<string, string> }) {
  const [list, setList] = useState(team);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const set = (i: number, patch: Partial<Member>) => setList((l) => l.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  const upload = async (i: number, f?: File) => {
    if (!f) return;
    setBusy(i);
    setError(undefined);
    try {
      set(i, { photo: (await uploadFile(f, { kind: "image" })).url });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <input type="hidden" name="team" value={JSON.stringify(list)} />
      {list.map((m, i) => (
        <div key={i}>
          <div className="flex items-center gap-2">
            <label className="grid h-14 w-14 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-white/20 text-mist focus-within:border-gold">
              {m.photo ? <img src={m.photo} alt="" className="h-full w-full object-cover" /> : busy === i ? <span className="text-[0.6rem]">Subiendo</span> : <ImagePlus className="h-5 w-5" />}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`Foto de ${m.name || `la persona ${i + 1}`}`} onChange={(e) => { void upload(i, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <div className="grid flex-1 gap-2 sm:grid-cols-2">
              <input value={m.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Nombre" aria-label={`Nombre, persona ${i + 1}`} className="field" />
              <input value={m.role} onChange={(e) => set(i, { role: e.target.value })} placeholder="Cargo" aria-label={`Cargo, persona ${i + 1}`} className="field" />
            </div>
            <button type="button" onClick={() => setList((l) => l.filter((_, j) => j !== i))} aria-label={`Quitar a ${m.name || `la persona ${i + 1}`}`} className="grid h-12 w-10 place-items-center text-mist hover:text-bad"><Trash2 className="h-4 w-4" /></button>
          </div>
          {errors?.[`team.${i}.name`] && <p className="mt-1 text-xs text-bad">{errors[`team.${i}.name`]}</p>}
        </div>
      ))}
      {error && <p className="text-xs text-bad">{error}</p>}
      {list.length < 16 && <button type="button" onClick={() => setList((l) => [...l, { name: "", role: "", photo: "" }])} className="btn btn-ghost btn-sm"><Plus className="h-4 w-4" /> Agregar persona</button>}
    </div>
  );
}
