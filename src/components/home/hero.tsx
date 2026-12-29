"use client";
import Link from "next/link";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Image from "next/image";
import { ArrowDown, Smartphone } from "lucide-react";
import { sitePhotos } from "@/lib/site-photos";
import { useDepth } from "@/components/motion/use-depth";
import { DnaHelix } from "@/components/motion/dna-helix";
import type { SiteContent } from "@/lib/site-content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Hero({ content }: { content: SiteContent["hero"] }) {
  const root = useRef<HTMLElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const { canAsk, ask } = useDepth(root, back);

  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Entrada
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.from(".h-eyebrow", { opacity: 0, y: 20, duration: 1.2 })
        .from(".h-line", { yPercent: 110, opacity: 0, duration: 1.6, stagger: 0.12 }, "-=0.9")
        .from(".h-sub", { opacity: 0, y: 24, duration: 1.2 }, "-=1.1")
        .from(".h-cta > *", { opacity: 0, y: 18, duration: 1, stagger: 0.08 }, "-=0.9")
        .from(".h-canvas", { opacity: 0, scale: 1.15, duration: 2.4 }, 0);

      // Al hacer scroll: el escenario se aleja y se oscurece (efecto Apple)
      gsap.to(".h-stage", {
        scale: 0.86,
        opacity: 0,
        yPercent: -8,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to(".h-canvas", {
        yPercent: 22,
        scale: 1.1,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="relative h-[100svh] min-h-[640px] overflow-hidden">
      <div className="h-canvas absolute inset-0">
        {/* La misma foto en dos capas: el fondo se mueve y el ganado, con el suelo que pisa, queda quieto. */}
        <div className="absolute inset-0 overflow-hidden opacity-80">
          <div ref={back} className="absolute inset-0 will-change-transform">
            <Image src="/images/finca/camino-fondo.jpg" alt="" fill priority sizes="120vw" className="scale-[1.2] md:scale-[1.12] object-cover object-[24%_center]" />
          </div>
          <Image src="/images/finca/camino-ganado.webp" alt={sitePhotos.hero.alt} fill priority sizes="100vw" className="object-cover object-[24%_center]" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/55 to-ink/5" />
        <DnaHelix className="absolute inset-0 h-full w-full opacity-60 mix-blend-screen" />
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_30%_60%,rgba(7,7,7,0.9),transparent)]" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-ink to-transparent" />
      </div>

      <div className="h-stage relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-[calc(var(--tabbar-h)+var(--safe-bottom)+3.5rem)] md:justify-center md:px-8 md:pb-0">
        <p className="h-eyebrow eyebrow">{content.eyebrow}</p>
        <h1 className="font-display mt-5 text-[clamp(3.2rem,11vw,9.5rem)] leading-[0.92] font-light">
          {/* El espacio inferior deja ver completas letras como la «q»; el margen negativo acerca las líneas. */}
          <span className="-mb-[0.32em] block overflow-hidden"><span className="h-line block pb-[0.22em]">{content.line1}</span></span>
          <span className="-mb-[0.14em] block overflow-hidden">
            <span className="h-line text-gold-gradient block pb-[0.22em] italic">{content.line2}</span>
          </span>
        </h1>
        <p className="h-sub mt-6 max-w-md text-[1.05rem] leading-relaxed text-mist md:text-lg">
          {content.subtitle}
        </p>
        <div className="h-cta mt-8 flex flex-wrap gap-3">
          <Link href="/catalogo" className="btn btn-gold">Ver catálogo</Link>
          <Link href="/razas" className="btn btn-ghost">Conocer las razas</Link>
        </div>
      </div>

      {canAsk && (
        <button type="button" onClick={ask} className="glass absolute top-[calc(var(--safe-top)+5.25rem)] right-5 z-20 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs text-ivory">
          <Smartphone className="h-4 w-4 text-gold" strokeWidth={1.7} /> Mover con el celular
        </button>
      )}

      <div className="pointer-events-none absolute bottom-8 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[0.65rem] tracking-[0.3em] text-dim uppercase md:flex">
        Desliza
        <ArrowDown className="h-4 w-4 animate-float" />
      </div>
    </section>
  );
}
