"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Camera, Film, ImagePlus, Play, Star, UploadCloud, Video, X } from "lucide-react";
import { ACCEPT, LIMITS } from "@/lib/media";
import { uploadFile } from "@/lib/upload-client";

const MAX_PHOTOS = 12;
const MAX_VIDEOS = 6;

type Job = { id: string; name: string; kind: "image" | "video"; progress: number; preview?: string; error?: string };

/**
 * Galería de fotos y videos para la ficha: arrastrar y soltar, varias a la vez, progreso real,
 * portada, vista previa de video y captura directa desde la cámara del celular.
 */
export function MediaGallery({ photos: initialPhotos = [], videos: initialVideos = [] }: { photos?: string[]; videos?: string[] }) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [videos, setVideos] = useState(initialVideos);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const shootPhoto = useRef<HTMLInputElement>(null);
  const shootVideo = useRef<HTMLInputElement>(null);
  const counts = useRef({ photos: initialPhotos.length, videos: initialVideos.length });

  const add = useCallback(async (list: FileList | File[] | null) => {
    if (!list?.length) return;
    setNotice(null);
    const files = Array.from(list);
    const queue: { file: File; kind: "image" | "video" }[] = [];
    const skipped: string[] = [];
    for (const file of files) {
      const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
      if (!kind) { skipped.push(`${file.name}: formato no admitido`); continue; }
      if (file.size > LIMITS[kind]) { skipped.push(`${file.name}: supera ${kind === "video" ? "300" : "15"} MB`); continue; }
      const c = counts.current;
      if (kind === "image" && c.photos >= MAX_PHOTOS) { skipped.push(`${file.name}: máximo ${MAX_PHOTOS} fotos`); continue; }
      if (kind === "video" && c.videos >= MAX_VIDEOS) { skipped.push(`${file.name}: máximo ${MAX_VIDEOS} videos`); continue; }
      if (kind === "image") c.photos++;
      else c.videos++;
      queue.push({ file, kind });
    }
    if (skipped.length) setNotice(skipped.join(" · "));

    // Hasta 3 subidas simultáneas.
    const run = async ({ file, kind }: (typeof queue)[number]) => {
      const id = Math.random().toString(36).slice(2);
      const preview = URL.createObjectURL(file);
      setJobs((j) => [...j, { id, name: file.name, kind, progress: 0, preview }]);
      try {
        const r = await uploadFile(file, { kind, onProgress: (p) => setJobs((j) => j.map((x) => (x.id === id ? { ...x, progress: p } : x))) });
        if (kind === "image") setPhotos((p) => [...p, r.url]);
        else setVideos((v) => [...v, r.url]);
        setJobs((j) => j.filter((x) => x.id !== id));
        URL.revokeObjectURL(preview);
      } catch (e) {
        if (kind === "image") counts.current.photos--;
        else counts.current.videos--;
        setJobs((j) => j.map((x) => (x.id === id ? { ...x, error: (e as Error).message } : x)));
      }
    };
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length) await run(queue.shift()!);
    });
    await Promise.all(workers);
  }, []);

  // Pegar imágenes desde el portapapeles (Ctrl/Cmd + V).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => /^(image|video)\//.test(f.type));
      if (files.length) void add(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [add]);

  const removePhoto = (p: string) => { setPhotos((x) => x.filter((y) => y !== p)); counts.current.photos--; };
  const removeVideo = (v: string) => { setVideos((x) => x.filter((y) => y !== v)); counts.current.videos--; };
  const makeCover = (p: string) => setPhotos((x) => [p, ...x.filter((y) => y !== p)]);

  return (
    <section className="card p-5 md:p-6">
      {photos.map((p) => <input key={p} type="hidden" name="photos" value={p} />)}
      {videos.map((v) => <input key={v} type="hidden" name="videos" value={v} />)}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="eyebrow">Fotos y videos</h2>
          <p className="mt-1 text-xs text-dim">
            {photos.length}/{MAX_PHOTOS} fotos · {videos.length}/{MAX_VIDEOS} videos · la primera foto es la portada
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => shootPhoto.current?.click()} className="btn btn-ghost btn-sm md:hidden"><Camera className="h-4 w-4" /> Foto</button>
          <button type="button" onClick={() => shootVideo.current?.click()} className="btn btn-ghost btn-sm md:hidden"><Video className="h-4 w-4" /> Grabar</button>
        </div>
      </div>

      {/* Zona de carga */}
      <button
        type="button"
        onClick={() => pick.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void add(e.dataTransfer.files); }}
        className={clsx(
          "group relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[26px] border border-dashed px-6 py-9 text-center transition-all duration-300",
          drag ? "scale-[1.01] border-gold bg-gold/10" : "border-white/15 bg-white/[0.02] hover:border-gold/50 hover:bg-white/[0.04]",
        )}
      >
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_0%,rgb(200_161_90_/_0.12),transparent)] opacity-0 transition-opacity group-hover:opacity-100" />
        <span className={clsx("gold-squircle grid h-14 w-14 place-items-center rounded-[18px] transition-transform duration-300", drag ? "scale-110" : "group-hover:-translate-y-0.5")}>
          <UploadCloud className="h-6 w-6" strokeWidth={1.8} />
        </span>
        <span className="relative">
          <span className="block font-medium">{drag ? "Suelte para subir" : "Arrastre fotos y videos aquí"}</span>
          <span className="mt-1 block text-xs text-mist">o toque para elegir de la galería · también puede pegar con ⌘V / Ctrl+V</span>
        </span>
        <span className="relative flex flex-wrap justify-center gap-1.5 text-[0.65rem] text-dim">
          <span className="chip !py-0.5"><ImagePlus className="h-3 w-3" /> JPG · PNG · WebP · AVIF · 15 MB</span>
          <span className="chip !py-0.5"><Film className="h-3 w-3" /> MP4 · MOV · WebM · 300 MB</span>
        </span>
      </button>
      <input ref={pick} type="file" multiple accept={`${ACCEPT.image},${ACCEPT.video}`} className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <input ref={shootPhoto} type="file" accept={ACCEPT.image} capture="environment" className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
      <input ref={shootVideo} type="file" accept={ACCEPT.video} capture="environment" className="hidden" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />

      {notice && <p className="mt-3 rounded-xl bg-warn/10 px-3 py-2 text-xs text-warn">{notice}</p>}

      {(photos.length > 0 || videos.length > 0 || jobs.length > 0) && (
        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {photos.map((p, i) => (
            <figure key={p} className="group relative aspect-square overflow-hidden rounded-2xl bg-graphite">
              <img src={p} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              {i === 0 ? (
                <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[0.6rem] font-bold text-ink"><Star className="h-3 w-3" fill="currentColor" /> Portada</span>
              ) : (
                <button type="button" onClick={() => makeCover(p)} className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[0.6rem] text-ivory opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 max-md:opacity-100">
                  Hacer portada
                </button>
              )}
              <RemoveButton onClick={() => removePhoto(p)} label="Quitar foto" />
            </figure>
          ))}
          {videos.map((v) => (
            <figure key={v} className="group relative aspect-square overflow-hidden rounded-2xl bg-graphite">
              <VideoThumb src={v} />
              <button type="button" onClick={() => setPlaying(v)} aria-label="Reproducir video" className="absolute inset-0 grid place-items-center bg-gradient-to-t from-black/60 to-transparent">
                <span className="glass grid h-11 w-11 place-items-center rounded-full border border-white/20 transition-transform group-hover:scale-110"><Play className="ml-0.5 h-5 w-5" fill="currentColor" /></span>
              </button>
              <span className="pointer-events-none absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[0.6rem] text-ivory"><Film className="h-3 w-3" /> Video</span>
              <RemoveButton onClick={() => removeVideo(v)} label="Quitar video" />
            </figure>
          ))}
          {jobs.map((j) => (
            <figure key={j.id} className="relative aspect-square overflow-hidden rounded-2xl bg-graphite">
              {j.preview && j.kind === "image" && <img src={j.preview} alt="" className="h-full w-full object-cover opacity-40" />}
              {j.preview && j.kind === "video" && <video src={j.preview} muted playsInline className="h-full w-full object-cover opacity-40" />}
              <div className="absolute inset-0 grid place-items-center p-2 text-center">
                {j.error ? (
                  <span className="text-[0.65rem] leading-tight text-bad">
                    {j.error}
                    <button type="button" onClick={() => setJobs((x) => x.filter((y) => y.id !== j.id))} className="mt-1 block w-full text-mist underline">Cerrar</button>
                  </span>
                ) : (
                  <ProgressRing value={j.progress} />
                )}
              </div>
            </figure>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs leading-relaxed text-dim">
        Consejo: en iPhone, para que los videos se vean en todos los equipos, use Ajustes › Cámara › Formatos › «Más compatible».
      </p>

      {playing && <Player src={playing} onClose={() => setPlaying(null)} />}
    </section>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="absolute top-1.5 right-1.5 z-10 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-ivory backdrop-blur transition-colors hover:bg-bad">
      <X className="h-4 w-4" />
    </button>
  );
}

/** Primer cuadro del video como miniatura (el fragmento #t=0.5 evita un cuadro negro). */
function VideoThumb({ src }: { src: string }) {
  return <video src={`${src}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />;
}

function ProgressRing({ value }: { value: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative grid h-14 w-14 place-items-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="3" />
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--color-gold)" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} className="transition-[stroke-dashoffset] duration-200" />
      </svg>
      <span className="text-[0.65rem] font-semibold">{Math.round(value * 100)}%</span>
    </span>
  );
}

function Player({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-4 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label="Video" onClick={onClose}>
      <button onClick={onClose} aria-label="Cerrar" className="glass absolute top-[calc(var(--safe-top)+1rem)] right-4 grid h-11 w-11 place-items-center rounded-full border border-white/10"><X className="h-5 w-5" /></button>
      <video src={src} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} className="slide-up max-h-[85dvh] w-full max-w-4xl rounded-3xl bg-black shadow-2xl" />
    </div>,
    document.body,
  );
}

