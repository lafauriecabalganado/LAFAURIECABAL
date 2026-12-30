"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Beef, BookUser, CornerDownLeft, FlaskConical, Handshake, Loader2, Receipt, Search, Snowflake, Users, X, type LucideIcon } from "lucide-react";
import type { Hit } from "@/server/search";
import { publishOptions, recordOptions } from "./create-sheet";
import { rank, visibleGroups, type Role } from "./nav-items";

type Row = { group: string; title: string; detail: string; href: string; icon: LucideIcon };
const icons: Record<string, LucideIcon> = { "Bovinos y genética": Beef, Clientes: Users, "Ventas y cotizaciones": Receipt, Laboratorio: FlaskConical, "Banco genético": Snowflake, Comisionistas: Handshake, Directorio: BookUser };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Buscador general: pantallas, acciones y registros en un solo cuadro. */
export function Command({ role, onClose }: { role: Role; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; hits: Hit[]; error?: boolean }>({ q: "", hits: [] });
  const [at, setAt] = useState(0);
  const term = q.trim();
  const remote = term.length >= 2;

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!remote) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const r = await fetch(`/admin/buscar?q=${encodeURIComponent(term)}`, { signal: stop.signal });
        if (!r.ok) throw new Error();
        setFound({ q: term, hits: (await r.json()).hits });
      } catch {
        if (!stop.signal.aborted) setFound({ q: term, hits: [], error: true });
      }
    }, 200);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [term, remote]);

  const local = useMemo<Row[]>(() => {
    const words = plain(term).split(/\s+/).filter(Boolean);
    const match = (s: string) => { const p = plain(s); return words.every((w) => p.includes(w)); };
    const pages = visibleGroups(role).flatMap((g) => g.items.filter((i) => match(`${i.label} ${g.label} ${i.words ?? ""}`)).map((i) => ({ group: "Ir a", title: i.label, detail: g.label, href: i.href, icon: i.icon })));
    if (!words.length) return pages;
    const actions = [...recordOptions, ...publishOptions].filter((o) => rank[role] >= rank[o.min] && match(`crear nuevo nueva anotar publicar ${o.title} ${o.text}`)).map((o) => ({ group: "Crear", title: o.title, detail: o.text, href: o.href, icon: o.icon }));
    return [...pages.slice(0, 5), ...actions.slice(0, 4)];
  }, [term, role]);

  const loading = remote && found.q !== term;
  const rows: Row[] = [...(remote ? found.hits.map((h) => ({ ...h, icon: icons[h.group] ?? Search })) : []), ...local];
  const current = Math.min(at, rows.length - 1);
  const go = (r?: Row) => { if (!r) return; onClose(); if (r.href.startsWith("/catalogo")) window.open(r.href, "_blank", "noopener"); else router.push(r.href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!rows.length) return;
      const next = (current + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
      setAt(next);
      list.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(rows[current]); }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Buscar en el CRM"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="mx-auto mt-[max(0.75rem,var(--safe-top))] w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-coal text-ivory shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm lg:mt-[12vh]"
    >
      <div className="flex items-center gap-3 border-b border-line pr-2 pl-5">
        {loading ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-gold" /> : <Search className="h-5 w-5 shrink-0 text-mist" />}
        <input
          autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={onKey} maxLength={80}
          role="combobox" aria-expanded aria-controls={`${id}-list`} aria-activedescendant={rows.length ? `${id}-${current}` : undefined} aria-label="Buscar"
          placeholder="Cliente, animal, venta, pantalla…" autoComplete="off" spellCheck={false} enterKeyHint="go"
          className="h-16 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mist"
        />
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full text-mist hover:text-ivory"><X className="h-5 w-5" /></button>
      </div>
      <div ref={list} id={`${id}-list`} role="listbox" aria-label="Resultados" className="max-h-[min(60dvh,30rem)] overflow-y-auto overscroll-contain p-2">
        {rows.map((r, i) => (
          <div key={`${r.group}-${r.href}-${r.title}`}>
            {rows[i - 1]?.group !== r.group && <p className="px-3 pt-3 pb-1.5 text-xs text-mist">{r.group}</p>}
            <button
              type="button" role="option" id={`${id}-${i}`} data-i={i} aria-selected={i === current} tabIndex={-1}
              onMouseMove={() => i !== current && setAt(i)} onClick={() => go(r)}
              className={clsx("flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left", i === current && "bg-white/[0.07]")}
            >
              <r.icon className={clsx("h-[18px] w-[18px] shrink-0", i === current ? "text-gold" : "text-mist")} strokeWidth={1.7} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm">{r.title}</span>{r.detail && <span className="block truncate text-xs text-mist">{r.detail}</span>}</span>
              {i === current && <CornerDownLeft className="hidden h-4 w-4 shrink-0 text-dim lg:block" />}
            </button>
          </div>
        ))}
        {!rows.length && !loading && <p className="px-3 py-8 text-center text-sm text-mist">Nada coincide con «{term}».</p>}
        {found.error && found.q === term && <p role="alert" className="px-3 py-3 text-sm text-bad">No se pudieron buscar los registros. Revise su conexión.</p>}
      </div>
    </dialog>
  );
}
