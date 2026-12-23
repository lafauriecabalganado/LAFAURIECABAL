"use client";
import Image from "next/image";
import { useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { sitePhotos, type SitePhotoKey } from "@/lib/site-photos";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Imagen panorámica que se abre al hacer scroll (efecto Apple) con una leyenda. */
export function Cinematic({ photo, caption, eyebrow }: { photo: SitePhotoKey; caption: string; eyebrow: string }) {
  const root = useRef<HTMLDivElement>(null);
  const p = sitePhotos[photo];
  useGSAP(
    () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const st = { trigger: root.current, start: "top bottom", end: "center center", scrub: true };
      gsap.fromTo(".cin-frame", { clipPath: "inset(12% 10% 12% 10% round 2.5rem)" }, { clipPath: "inset(0% 0% 0% 0% round 2rem)", ease: "none", scrollTrigger: st });
      gsap.fromTo(".cin-img", { scale: 1.25 }, { scale: 1, ease: "none", scrollTrigger: { ...st, end: "bottom top" } });
    },
    { scope: root },
  );
  return (
    <div ref={root} className="px-3 md:px-8">
      <div className="cin-frame relative mx-auto h-[62svh] max-w-[1600px] overflow-hidden rounded-[2rem] md:h-[82vh]">
        <Image src={p.src} alt={p.alt} fill sizes="100vw" className="cin-img object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/10" />
        <div className="absolute inset-x-0 bottom-0 p-6 md:p-14">
          <p className="eyebrow">{eyebrow}</p>
          <p className="font-display mt-3 max-w-3xl text-3xl leading-[1.05] md:text-6xl">{caption}</p>
        </div>
      </div>
    </div>
  );
}
