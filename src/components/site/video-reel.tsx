"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";

/** Videos del ejemplar: miniaturas con el primer cuadro y reproductor a pantalla completa. */
export function VideoReel({ videos, name }: { videos: string[]; name: string }) {
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", k);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  if (!videos.length) return null;
  return (
    <div>
      <p className="eyebrow mb-3 mt-2">En video</p>
      <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto">
        {videos.map((v, i) => (
          <button
            key={v}
            onClick={() => setOpen(v)}
            aria-label={`Ver video ${i + 1} de ${name}`}
            className="group relative aspect-video w-64 shrink-0 snap-start overflow-hidden rounded-2xl bg-graphite ring-1 ring-white/10 md:w-72"
          >
            <video src={`${v}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <span className="glass absolute top-1/2 left-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/25 transition-transform duration-300 group-hover:scale-110">
              <Play className="ml-0.5 h-6 w-6" fill="currentColor" />
            </span>
            <span className="absolute bottom-2.5 left-3 text-xs font-medium">Video {i + 1}</span>
          </button>
        ))}
      </div>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[90] grid place-items-center bg-black/92 p-4 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label={`Video de ${name}`} onClick={() => setOpen(null)}>
            <button onClick={() => setOpen(null)} aria-label="Cerrar" className="glass absolute top-[calc(var(--safe-top)+1rem)] right-4 grid h-11 w-11 place-items-center rounded-full border border-white/10">
              <X className="h-5 w-5" />
            </button>
            <video src={open} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} className="max-h-[85dvh] w-full max-w-5xl rounded-3xl bg-black shadow-[0_40px_140px_-30px_rgb(200_161_90_/_0.45)]" />
          </div>,
          document.body,
        )}
    </div>
  );
}
