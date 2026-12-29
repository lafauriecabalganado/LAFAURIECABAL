"use client";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Image from "next/image";
import { sitePhotos } from "@/lib/site-photos";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Banda de texto gigante que se desliza en direcciones opuestas al hacer scroll. */
export function ParallaxBand({ lines }: { lines: [string, string] }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const st = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true };
      gsap.fromTo(".pb-a", { xPercent: 0 }, { xPercent: -25, ease: "none", scrollTrigger: st });
      gsap.fromTo(".pb-b", { x: () => -0.25 * innerWidth }, { x: 0, ease: "none", scrollTrigger: { ...st, invalidateOnRefresh: true } });
      gsap.fromTo(".pb-img", { yPercent: -12 }, { yPercent: 12, ease: "none", scrollTrigger: st });
    },
    { scope: root },
  );
  return (
    <div ref={root} className="relative overflow-hidden border-y border-line py-14 md:py-24" aria-hidden>
      <div className="pb-img absolute -inset-y-[15%] inset-x-0 -z-10">
        <Image src={sitePhotos.franja.src} alt="" fill sizes="100vw" className="object-cover opacity-40 grayscale" />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink via-ink/40 to-ink" />
      <p className="pb-a font-display text-[16vw] leading-none whitespace-nowrap text-white/[0.14] md:text-[11vw]">
        {Array(4).fill(lines[0]).join(" · ")}
      </p>
      <p className="pb-b font-display text-gold-gradient -mb-[0.25em] w-max pb-[0.25em] text-[16vw] leading-none whitespace-nowrap italic opacity-60 md:text-[11vw]">
        {Array(4).fill(lines[1]).join(" · ")}
      </p>
    </div>
  );
}
