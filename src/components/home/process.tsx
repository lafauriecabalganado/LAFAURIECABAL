"use client";
import { useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Dna, FlaskConical, ScanSearch, ShieldCheck, Truck } from "lucide-react";
import clsx from "clsx";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const steps = [
  { icon: ScanSearch, title: "Selección", text: "Elegimos reproductores por fenotipo, fertilidad, temperamento y desempeño en el trópico. Sin atajos." },
  { icon: Dna, title: "Evaluación genética", text: "DEP, pruebas de progenie y genómica para predecir lo que cada animal heredará a su descendencia." },
  { icon: FlaskConical, title: "Reproducción asistida", text: "Transferencia de embriones, FIV y colecta de semen para multiplicar la mejor genética con precisión." },
  { icon: ShieldCheck, title: "Registro y trazabilidad", text: "Registro genealógico, identificación ICA / SINIGAN y certificados sanitarios en cada ejemplar." },
  { icon: Truck, title: "Entrega y acompañamiento", text: "Logística, adaptación y asesoría técnica posventa. Nuestro trabajo continúa en su finca." },
];

/** Narrativa fija: la ilustración permanece mientras los pasos avanzan (scrollytelling). */
export function Process() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>(".p-step").forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (s) => s.isActive && setActive(i),
        });
      });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.to(".p-progress", {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { trigger: ".p-steps", start: "top 55%", end: "bottom 55%", scrub: true },
      });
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
      <div className="mt-14 grid gap-10 md:grid-cols-2 md:gap-20">
        <div className="sticky top-24 hidden h-[60vh] md:block">
          <div className="card grain relative flex h-full items-center justify-center overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_40%,rgba(200,161,90,0.18),transparent)]" />
            <div key={active} className="relative flex flex-col items-center text-center animate-fade-up">
              <span className="grid h-28 w-28 place-items-center rounded-[2rem] bg-gold/10 text-gold ring-1 ring-gold/25">
                <Icon className="h-12 w-12" strokeWidth={1.2} />
              </span>
              <span className="font-display mt-8 text-[7rem] leading-none text-white/[0.06]">0{active + 1}</span>
            </div>
          </div>
        </div>
        <div className="p-steps relative pl-8 md:pl-10">
          <span className="absolute top-0 left-0 h-full w-px bg-line" />
          <span className="p-progress absolute top-0 left-0 h-full w-px origin-top scale-y-0 bg-gradient-to-b from-gold-soft to-gold" />
          {steps.map((s, i) => (
            <div key={s.title} className="p-step py-10 md:py-[14vh]">
              <span
                className={clsx(
                  "absolute -left-[5px] mt-2 h-[11px] w-[11px] rounded-full border transition-all duration-500",
                  i <= active ? "border-gold bg-gold shadow-[0_0_20px_rgba(200,161,90,0.8)]" : "border-line bg-ink",
                )}
              />
              <s.icon className="h-6 w-6 text-gold md:hidden" strokeWidth={1.5} />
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
