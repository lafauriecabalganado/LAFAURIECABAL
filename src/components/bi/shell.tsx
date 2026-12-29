"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

export const VIEWS = { resumen: "Resumen", contabilidad: "Contabilidad", clientes: "Clientes", web: "Visitantes" } as const;
export type View = keyof typeof VIEWS;
export type Tab = { view: View; href: string };
export type Option = { key: string; label: string; href: string };

/**
 * Pestañas y período del tablero. Las direcciones llegan armadas del servidor, que sabe qué período usa cada pestaña.
 * Al cambiar, lo anterior queda atenuado hasta que llega lo nuevo.
 */
export function BiShell({ view, tabs, options, option, demo, toggle, live, children }: { view: View; tabs: Tab[]; options: Option[]; option?: string; demo: boolean; toggle: string; live?: number; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (href: string) => start(() => router.push(href, { scroll: false }));

  // Visitantes se actualiza solo cada minuto.
  const auto = live != null;
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => clearInterval(id);
  }, [auto, router]);

  return (
    <>
      <div className="no-scrollbar -mx-4 mb-5 flex gap-6 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0" role="group" aria-label="Análisis">
        {tabs.map((t) => (
          <button key={t.view} type="button" aria-pressed={t.view === view} onClick={() => t.view !== view && go(t.href)} className={clsx("-mb-px shrink-0 border-b-2 pb-3 text-sm transition-colors", t.view === view ? "border-gold text-ivory" : "border-transparent text-mist hover:text-ivory")}>{VIEWS[t.view]}</button>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-3">
          {options.length ? (
            <div role="group" aria-label="Período" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/5 p-1">
              {options.map((o) => (
                <button key={o.key} type="button" aria-pressed={o.key === option} onClick={() => o.key !== option && go(o.href)} className={clsx("min-h-9 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors", o.key === option ? "bg-gold text-ink" : "text-mist hover:text-ivory")}>{o.label}</button>
              ))}
            </div>
          ) : <p className="text-xs text-mist">Usa todo el historial de compras.</p>}
          {live != null && <p className="flex items-center gap-2 text-xs text-mist"><span className={clsx("h-2 w-2 rounded-full", live ? "bg-ok" : "bg-dim")} />{live === 1 ? "1 visitante ahora" : `${live} visitantes ahora`}</p>}
        </div>
        {!demo && <button type="button" onClick={() => go(toggle)} className="text-xs text-mist underline decoration-line underline-offset-4 hover:text-ivory">Ver con datos de ejemplo</button>}
      </div>
      {demo && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          <p><b className="text-warn">Datos de ejemplo.</b> Ninguna cifra es de su negocio y nada de esto se guarda.</p>
          <button type="button" onClick={() => go(toggle)} className="btn btn-ghost btn-sm">Ver mis datos</button>
        </div>
      )}
      <div aria-busy={pending} className={clsx("transition-opacity duration-300", pending && "opacity-50")}>{children}</div>
    </>
  );
}
