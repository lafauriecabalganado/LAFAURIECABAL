"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Pause, Play } from "lucide-react";
import clsx from "clsx";
import { sitePhotos, type SitePhotoKey } from "@/lib/site-photos";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const tiles: { photo: SitePhotoKey; label: string; span: string }[] = [
  { photo: "silvopastoril", label: "Pastos y leucaena", span: "col-span-2" },
  { photo: "razas", label: "Gyr y Brahman en potrero", span: "" },
  { photo: "contacto", label: "Sombra natural", span: "" },
  { photo: "legal", label: "Reserva de forraje", span: "col-span-2" },
];

/** Video real de la finca, sin sonido: se reproduce solo mientras está en pantalla. */
function FarmVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    stopped.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) v.pause();
        else if (!stopped.current) v.play().catch(() => {});
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    stopped.current = !v.paused;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <div className="relative h-full overflow-hidden rounded-[2.25rem] border border-gold/25 bg-coal shadow-[0_40px_120px_-40px_rgba(200,161,90,0.45)]">
      <video
        ref={ref}
        src="/videos/finca.mp4"
        poster="/images/finca/video.jpg"
        aria-label="Ganado blanco entre pasto alto y árboles de sombra en la finca"
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 p-5">
        <p className="text-sm text-ivory">Un día en el potrero</p>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pausar video" : "Reproducir video"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-black/45 text-ivory ring-1 ring-white/20 backdrop-blur-md transition active:scale-90"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </button>
      </div>
    </div>
  );
}

/** Fotos y video propios de la finca. */
export function FarmGallery() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.utils.toArray<HTMLElement>(".fg-img").forEach((el) => {
        gsap.fromTo(el, { yPercent: -7, scale: 1.16 }, {
          yPercent: 7, scale: 1.16, ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="mx-auto max-w-7xl px-5 pt-24 md:px-8 md:pt-36">
      <p className="eyebrow" data-reveal>La finca</p>
      <h2 className="font-display mt-3 max-w-3xl text-4xl leading-[1.05] md:text-6xl" data-reveal>
        Nuestra tierra, <span className="text-gold italic">nuestro ganado.</span>
      </h2>
      <div className="mt-10 grid gap-4 md:mt-14 md:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)]">
        <div className="aspect-[9/14] md:aspect-[9/16]" data-reveal><FarmVideo /></div>
        <div className="grid auto-rows-[44vw] grid-cols-2 gap-4 md:auto-rows-fr">
          {tiles.map((t) => (
            <figure key={t.photo} className={clsx("relative overflow-hidden rounded-[1.75rem] border border-line", t.span)} data-reveal>
              <Image src={sitePhotos[t.photo].src} alt={sitePhotos[t.photo].alt} fill sizes="(min-width: 768px) 60vw, 100vw" className="fg-img object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-sm text-ivory md:p-5">{t.label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
