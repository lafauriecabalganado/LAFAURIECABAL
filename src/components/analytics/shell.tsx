"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { RANGES, type RangeKey } from "@/lib/analytics-ranges";

/** Filtro de fechas único para todo el panel. Al cambiarlo se conserva lo anterior, atenuado, hasta que llega lo nuevo. */
export function AnalyticsShell({ range, live, children }: { range: RangeKey; live: number; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60_000);
    return () => clearInterval(id);
  }, [router]);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div role="group" aria-label="Período" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/5 p-1">
          {(Object.keys(RANGES) as RangeKey[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={k === range}
              onClick={() => k !== range && start(() => router.push(`/admin/analitica?rango=${k}`, { scroll: false }))}
              className={clsx("min-h-9 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors", k === range ? "bg-gold text-ink" : "text-mist hover:text-ivory")}
            >
              {RANGES[k].label}
            </button>
          ))}
        </div>
        <p className="flex items-center gap-2 text-xs text-mist">
          <span className={clsx("h-2 w-2 rounded-full", live ? "bg-ok" : "bg-dim")} />
          {live === 1 ? "1 visitante ahora" : `${live} visitantes ahora`}
        </p>
      </div>
      <div aria-busy={pending} className={clsx("transition-opacity duration-300", pending && "opacity-50")}>{children}</div>
    </>
  );
}
