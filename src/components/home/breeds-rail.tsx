"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { labels } from "@/lib/format";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type B = { id: string; slug: string; name: string; origin: string | null; summary: string | null; accent: string; imageUrl: string | null; aptitude: keyof typeof labels.aptitude; available: number };

/**
 * Escritorio: la sección se fija y las razas se desplazan en horizontal con el scroll.
 * Móvil: carrusel táctil con "snap", natural al pulgar.
 */
export function BreedsRail({ breeds }: { breeds: B[] }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px)", () => {
        const el = track.current!;
        const distance = () => el.scrollWidth - window.innerWidth + 64;
        gsap.to(el, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });
        gsap.utils.toArray<HTMLElement>(".rail-card").forEach((card) => {
          const img = card.querySelector(".rail-img");
          if (img) gsap.fromTo(img, { xPercent: -6, scale: 1.12 }, { xPercent: 6, scale: 1.12, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, scrub: true } });
          gsap.fromTo(card.querySelector(".rail-num"), { xPercent: 30 }, { xPercent: -30, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, scrub: true } });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="relative overflow-hidden py-20 md:flex md:h-[100svh] md:flex-col md:justify-center md:py-0 md:pt-16">
      <div className="mx-auto w-full max-w-7xl px-5 md:px-8">
        <p className="eyebrow" data-reveal>Razas</p>
        <h2 className="font-display mt-3 max-w-2xl text-4xl leading-[1.05] md:text-6xl" data-reveal>
          Cada raza, un propósito. <span className="text-mist">Todas, seleccionadas.</span>
        </h2>
      </div>
      <div
        ref={track}
        className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mt-14 md:snap-none md:gap-6 md:overflow-visible md:px-8"
        data-lenis-prevent-touch
      >
        {breeds.map((b, i) => (
          <Link
            key={b.id}
            href={`/razas/${b.slug}`}
            className="rail-card group relative flex h-[440px] w-[78vw] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[2rem] border border-line p-6 transition-colors duration-500 hover:border-gold/40 md:h-[62vh] md:w-[34vw] md:max-w-[480px] md:p-8"
            style={{ background: `radial-gradient(110% 80% at 100% 0%, ${b.accent}40, transparent 60%), linear-gradient(170deg, #191816, #0b0b0a)` }}
          >
            {b.imageUrl && (
              <>
                <Image
                  src={b.imageUrl}
                  alt={`Raza ${b.name}`}
                  fill
                  sizes="(min-width: 768px) 34vw, 78vw"
                  className="rail-img object-cover opacity-80 transition-transform duration-[1.6s] ease-[var(--ease-apple)] group-hover:scale-[1.06]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10" />
              </>
            )}
            <span className="rail-num font-display pointer-events-none absolute -right-4 -bottom-10 text-[12rem] leading-none text-white/[0.04] md:text-[16rem]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="relative flex items-center justify-between">
              <span className="chip !bg-black/40 backdrop-blur">{labels.aptitude[b.aptitude]}</span>
              <span className="rounded-full bg-black/40 px-2.5 py-1 text-xs text-ivory/80 backdrop-blur">{b.available} {b.available === 1 ? "disponible" : "disponibles"}</span>
            </div>
            <div className="relative">
              <p className="text-xs tracking-wide text-gold">{b.origin}</p>
              <h3 className="font-display mt-2 text-4xl leading-none md:text-5xl">{b.name}</h3>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">{b.summary}</p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-gold">
                Explorar <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
              </span>
            </div>
          </Link>
        ))}
        <div className="w-1 shrink-0 md:w-8" />
      </div>
    </section>
  );
}
