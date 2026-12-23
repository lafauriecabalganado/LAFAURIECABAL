"use client";
import { useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Dna, FlaskConical, ScanSearch, ShieldCheck, Truck } from "lucide-react";
import clsx from "clsx";
import Image from "next/image";
import { sitePhotos } from "@/lib/site-photos";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const steps = [
  { photo: sitePhotos.seleccion, icon: ScanSearch, title: "Selección", text: "Elegimos reproductores por fenotipo, fertilidad, temperamento y desempeño en el trópico. Sin atajos." },
  { photo: sitePhotos.evaluacion, icon: Dna, title: "Evaluación genética", text: "DEP, pruebas de progenie y genómica para predecir lo que cada animal heredará a su descendencia." },
  { photo: sitePhotos.reproduccion, icon: FlaskConical, title: "Reproducción asistida", text: "Transferencia de embriones, FIV y colecta de semen para multiplicar la mejor genética con precisión." },
  { photo: sitePhotos.registro, icon: ShieldCheck, title: "Registro y trazabilidad", text: "Registro genealógico, identificación ICA / SINIGAN y certificados sanitarios en cada ejemplar." },
  { photo: sitePhotos.contacto, icon: Truck, title: "Entrega y acompañamiento", text: "Logística, adaptación y asesoría técnica posventa. Nuestro trabajo continúa en su finca." },
];

/** Narrativa fija: la ilustración permanece mientras los pasos avanzan (scrollytelling). */
export function Process() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      // Paso activo: el que cruza la línea del 55 % de la pantalla. Se usa IntersectionObserver porque
      // no depende de posiciones precalculadas (la sección de razas, al fijarse, las desplazaba).
      const steps = gsap.utils.toArray<HTMLElement>(".p-step");
      const observer = new IntersectionObserver(
        (entries) => {
          for (const e of entries) if (e.isIntersecting) setActive(steps.indexOf(e.target as HTMLElement));
        },
        // En celular la foto fija ocupa la mitad de arriba: la línea de activación va más abajo.
        { rootMargin: matchMedia("(min-width: 768px)").matches ? "-55% 0px -44% 0px" : "-68% 0px -31% 0px" },
      );
      steps.forEach((el) => observer.observe(el));
      const disconnect = () => observer.disconnect();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return disconnect;
      gsap.to(".p-progress", {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { trigger: ".p-steps", start: "top 55%", end: "bottom 55%", scrub: true },
      });
      return disconnect;
    },
    { scope: root },
  );

  const Icon = steps[active].icon;
  return (
    <section ref={root} className="relative mx-auto max-w-7xl px-5 py-24 md:px-8 md:py-36">
      <p className="eyebrow" data-reveal>Método</p>
      <h2 className="font-display mt-3 max-w-3xl text-4xl leading-[1.05] md:text-6xl" data-reveal>
        Del pedigrí a su potrero.
      </h2>
      <div className="mt-10 md:mt-14 md:grid md:grid-cols-2 md:gap-20">
        <div className="sticky top-[calc(var(--safe-top)+3.75rem)] z-10 h-[38svh] md:top-24 md:h-[60vh]">
          <div className="card relative h-full overflow-hidden">
            {steps.map((s, i) => (
              <Image
                key={s.title}
                src={s.photo.src}
                alt={s.photo.alt}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className={clsx(
                  "object-cover transition-all duration-[1.2s] ease-[var(--ease-apple)]",
                  i === active ? "scale-100 opacity-100" : "scale-110 opacity-0",
                )}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/10" />
            <div key={active} className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 animate-fade-up md:p-8">
              <span className="grid h-12 w-12 place-items-center md:h-16 md:w-16 rounded-2xl bg-black/40 text-gold ring-1 ring-gold/30 backdrop-blur-md">
                <Icon className="h-8 w-8" strokeWidth={1.3} />
              </span>
              <span className="font-display text-[4rem] leading-none md:text-[6rem] text-white/25">0{active + 1}</span>
            </div>
          </div>
        </div>
        <div className="p-steps relative mt-8 pl-8 md:mt-0 md:pl-10">
          <span className="absolute top-0 left-0 h-full w-px bg-line" />
          <span className="p-progress absolute top-0 left-0 h-full w-px origin-top scale-y-0 bg-gradient-to-b from-gold-soft to-gold" />
          {steps.map((s, i) => (
            <div key={s.title} className="p-step flex min-h-[42svh] flex-col justify-center md:block md:min-h-0 md:py-[14vh]">
              <span
                className={clsx(
                  "absolute -left-[5px] mt-2 h-[11px] w-[11px] rounded-full border transition-all duration-500",
                  i <= active ? "border-gold bg-gold shadow-[0_0_20px_rgba(200,161,90,0.8)]" : "border-line bg-ink",
                )}
              />
              <h3 className={clsx("font-display mt-3 text-3xl transition-colors duration-500 md:mt-0 md:text-4xl", i === active ? "text-ivory" : "text-ivory/35")}>
                {s.title}
              </h3>
              <p className={clsx("mt-3 max-w-md leading-relaxed transition-colors duration-500", i === active ? "text-mist" : "text-dim")}>{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
