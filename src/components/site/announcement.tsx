"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { SiteContent } from "@/lib/site-content";

/** Cápsula flotante con el aviso publicado desde CRM → Configuración → Sitio web. Se puede cerrar por sesión. */
export function Announcement({ a }: { a: SiteContent["announcement"] }) {
  const id = `lfc_ann_${a.text.length}_${a.text.slice(0, 12)}`;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!a.active || !a.text) return;
    const t = setTimeout(() => setShow(sessionStorage.getItem(id) !== "1"), 1200);
    return () => clearTimeout(t);
  }, [a.active, a.text, id]);
  if (!show) return null;

  const body = (
    <>
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
      </span>
      <span className="truncate">{a.text}</span>
      {a.href && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-gold" />}
    </>
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+4rem)] z-40 flex justify-center px-4 md:top-[calc(var(--safe-top)+4.75rem)]">
      <div className="glow-border pointer-events-auto flex max-w-full animate-fade-up items-center gap-1 rounded-full py-1 pr-1 pl-4 text-[0.8rem] text-gold-soft shadow-[0_12px_40px_-12px_rgba(200,161,90,0.5)]">
        {a.href ? (
          <Link href={a.href} className="flex min-w-0 items-center gap-2.5 py-1">{body}</Link>
        ) : (
          <span className="flex min-w-0 items-center gap-2.5 py-1">{body}</span>
        )}
        <button
          onClick={() => { sessionStorage.setItem(id, "1"); setShow(false); }}
          className="ml-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-mist hover:bg-white/10 hover:text-ivory"
          aria-label="Cerrar aviso"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
