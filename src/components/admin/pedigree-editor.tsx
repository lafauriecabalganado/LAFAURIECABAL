"use client";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Check, Mars, Pencil, Plus, Trash2, Venus } from "lucide-react";
import { ancestorLabels, type Ancestor, type AncestorKey } from "@/lib/registry";

/** Ruta desde el animal: p = padre, m = madre. «pm» es la madre del padre. */
export type Path = "p" | "m" | AncestorKey;
export type Family = Partial<Record<Path, Ancestor>>;

/** En profundidad: así la lista se lee como árbol en el celular y se acomoda en columnas en pantallas grandes. */
export const PATHS: Path[] = ["p", "pp", "ppp", "ppm", "pm", "pmp", "pmm", "m", "mp", "mpp", "mpm", "mm", "mmp", "mmm"];
const DEGREES = ["Animal", "Padres", "Abuelos", "Bisabuelos"];
const FIELDS = [
  { key: "name", label: "Nombre", max: 120 },
  { key: "number", label: "Número", max: 30 },
  { key: "registration", label: "Registro", max: 40 },
] as const;

const labelOf = (p: Path) => (p === "p" ? "Padre" : p === "m" ? "Madre" : ancestorLabels[p]);
const has = (a?: Ancestor) => Boolean(a?.name?.trim() || a?.number?.trim() || a?.registration?.trim());
export const countFamily = (f: Family) => PATHS.filter((p) => has(f[p])).length;

/** Fila y alto dentro de la cuadrícula de ocho filas: cada grado divide en dos el espacio del anterior. */
function place(path: string): React.CSSProperties {
  const span = 8 >> path.length;
  const row = 1 + [...path].reduce((s, c, i) => s + (c === "m" ? 8 >> (i + 1) : 0), 0);
  return { "--c": path.length + 1, "--r": `${row} / span ${span}` } as React.CSSProperties;
}
const CELL = "relative xl:col-[var(--c)] xl:row-[var(--r)] xl:flex xl:items-center xl:py-1.5";

/** Genealogía que crece por grados: al anotar un animal aparecen los espacios para sus padres. */
export function PedigreeEditor({ animalName, family, onChange }: { animalName: string; family: Family; onChange: (path: Path, value: Ancestor) => void }) {
  const [open, setOpen] = useState<Path>();
  const focus = useRef<Path>(undefined);
  const root = useRef<HTMLDivElement>(null);

  const above = (p: string) => PATHS.filter((k) => k !== p && k.startsWith(p) && has(family[k]));
  const visible = (p: string) => p.length === 1 || has(family[p.slice(0, -1) as Path]) || above(p.slice(0, -1)).length > 0;
  const paths = PATHS.filter(visible);

  // Al terminar un animal, el teclado sigue en el espacio de su padre.
  useEffect(() => {
    if (open || !focus.current) return;
    root.current?.querySelector<HTMLElement>(`[data-node="${focus.current}"]`)?.focus();
    focus.current = undefined;
  }, [open]);

  const close = (p: Path) => {
    const next = `${p}p` as Path;
    focus.current = has(family[p]) && PATHS.includes(next) && !has(family[next]) ? next : p;
    setOpen(undefined);
  };
  const remove = (p: Path) => {
    const line = above(p);
    if (line.length && !confirm(`También ${line.length === 1 ? "se quita 1 antepasado" : `se quitan ${line.length} antepasados`} de ${family[p]?.name || labelOf(p).toLowerCase()}. ¿Continuar?`)) return;
    [p, ...line].forEach((k) => onChange(k, {}));
    focus.current = p;
    setOpen(undefined);
  };

  return (
    <div ref={root}>
      <div className="mb-2 hidden grid-cols-4 text-xs text-mist xl:grid" aria-hidden>
        {DEGREES.map((d, i) => <span key={d} className={i ? "pl-8" : ""}>{d}</span>)}
      </div>
      <ul className="xl:grid xl:grid-cols-4">
        <li style={place("")} className={CELL}>
          <div className="w-full rounded-2xl border border-gold/50 bg-gold/10 px-4 py-3">
            <span className="block text-xs text-gold-soft">Animal</span>
            <span className={clsx("block font-display text-lg leading-tight break-words", !animalName.trim() && "text-mist")}>{animalName.trim() || "Sin nombre aún"}</span>
          </div>
          <Stem />
        </li>
        {paths.map((p) => {
          const a = family[p];
          const filled = has(a);
          const Sex = p.endsWith("p") ? Mars : Venus;
          return (
            <li key={p} style={place(p)} className={clsx(CELL, "pt-2 xl:pl-8")}>
              <Lines path={p} />
              <div className={["pl-6", "pl-12", "pl-[4.5rem]"][p.length - 1] + " w-full min-w-0 xl:pl-0"}>
                {open === p ? (
                  <fieldset
                    className="rounded-2xl border border-gold/60 bg-smoke p-3"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); close(p); }
                      if (e.key === "Escape") { e.preventDefault(); close(p); }
                    }}
                  >
                    <legend className="sr-only">{labelOf(p)}</legend>
                    <p className="mb-2 flex items-center gap-1.5 text-xs text-gold-soft" aria-hidden><Sex className="h-3.5 w-3.5 shrink-0" />{labelOf(p)}</p>
                    <div className="space-y-2">
                      {FIELDS.map((f, i) => (
                        <input
                          key={f.key}
                          autoFocus={i === 0}
                          aria-label={`${labelOf(p)}: ${f.label.toLowerCase()}`}
                          placeholder={f.label}
                          maxLength={f.max}
                          autoComplete="off"
                          enterKeyHint="done"
                          value={a?.[f.key] ?? ""}
                          onChange={(e) => onChange(p, { ...a, [f.key]: e.target.value })}
                          className={clsx("field !min-h-11 !px-3 !py-2", i > 0 && "font-mono")}
                        />
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button type="button" onClick={() => close(p)} className="btn btn-gold btn-sm"><Check className="h-4 w-4" /> Listo</button>
                      {(filled || above(p).length > 0) && <button type="button" onClick={() => remove(p)} aria-label={`Quitar ${labelOf(p).toLowerCase()}`} className="grid h-11 w-11 place-items-center rounded-full text-mist hover:text-bad"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  </fieldset>
                ) : filled ? (
                  <button type="button" data-node={p} onClick={() => setOpen(p)} className="group/node flex w-full items-start justify-between gap-2 rounded-2xl border border-line bg-white/[0.04] px-4 py-3 text-left transition-colors hover:border-gold/50">
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-xs text-mist"><Sex className="h-3.5 w-3.5 shrink-0" />{labelOf(p)}</span>
                      <span className="mt-0.5 block text-sm font-medium break-words">{a?.name || "Sin nombre"}</span>
                      {(a?.number || a?.registration) && <span className="block font-mono text-xs break-words text-mist">{[a.number, a.registration].filter(Boolean).join(" · ")}</span>}
                    </span>
                    <Pencil aria-label="Editar" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-dim group-hover/node:text-gold" />
                  </button>
                ) : (
                  <button type="button" data-node={p} onClick={() => setOpen(p)} className="flex min-h-11 w-full items-center gap-2 rounded-2xl border border-dashed border-white/20 px-4 py-2 text-left text-xs text-mist transition-colors hover:border-gold/60 hover:text-ivory">
                    <Plus className="h-4 w-4 shrink-0 text-gold" />{labelOf(p)}
                  </button>
                )}
              </div>
              {p.length < 3 && paths.includes(`${p}p` as Path) && <Stem />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Tramo que sale de un animal hacia sus padres (pantallas grandes). */
const Stem = () => <span aria-hidden className="absolute top-1/2 left-full hidden w-4 border-t border-gold/40 xl:block" />;

/** Ramas del árbol: guías verticales en el celular, llaves entre columnas en pantallas grandes. */
function Lines({ path }: { path: Path }) {
  const father = path.endsWith("p");
  return (
    <span aria-hidden>
      {[...path].map((c, i) => {
        const last = i === path.length - 1;
        if (!last && c === "m") return null;
        return <span key={i} style={{ left: `${i * 1.5 + 0.6}rem` }} className={clsx("absolute top-0 border-l border-gold/40 xl:hidden", last && !father ? "h-8" : "bottom-0")} />;
      })}
      <span style={{ left: `${(path.length - 1) * 1.5 + 0.6}rem` }} className="absolute top-8 w-3.5 border-t border-gold/40 xl:hidden" />
      <span className="absolute top-1/2 left-4 hidden w-4 border-t border-gold/40 xl:block" />
      <span className={clsx("absolute left-4 hidden border-l border-gold/40 xl:block", father ? "top-1/2 bottom-0" : "top-0 bottom-1/2")} />
    </span>
  );
}
