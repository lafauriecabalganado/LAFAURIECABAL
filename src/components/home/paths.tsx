import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { sitePhotos } from "@/lib/site-photos";

const paths = [
  { href: "/donadoras", photo: sitePhotos.ejemplares, title: "Busco una donadora", text: "Díganos si quiere leche, carne o doble propósito y le mostramos las hembras." },
  { href: "/donadoras/ofrecer", photo: sitePhotos.seleccion, title: "Tengo una donadora", text: "Ofrezca su mejor hembra para vender o para producir embriones." },
  { href: "/servicios", photo: sitePhotos.evaluacion, title: "Necesito un servicio", text: "Laboratorio, central de donadoras, exportación y asesoría." },
];

/** Tres puertas de entrada, según lo que busca el visitante. */
export function Paths() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-24 md:px-8 md:pb-36">
      <p className="eyebrow" data-reveal>Para empezar</p>
      <h2 className="font-display mt-3 max-w-3xl text-4xl leading-[1.05] md:text-6xl" data-reveal>¿Qué lo trae <span className="text-gold italic">por aquí?</span></h2>
      <div className="mt-12 flex flex-col gap-4 md:h-[540px] md:flex-row">
        {paths.map((p) => (
          <Link key={p.href} href={p.href} data-reveal className="group relative flex min-h-[300px] flex-1 flex-col justify-end overflow-hidden rounded-[2rem] border border-line p-7 transition-[flex-grow,border-color] duration-700 ease-[var(--ease-apple)] hover:border-gold/40 md:hover:grow-[1.7] md:focus-visible:grow-[1.7]">
            <Image src={p.photo.src} alt={p.photo.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover opacity-75 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:scale-[1.04]" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
            <span className="absolute top-6 right-6 grid h-11 w-11 place-items-center rounded-full bg-black/45 text-gold ring-1 ring-gold/30 backdrop-blur-md transition-colors duration-500 group-hover:bg-gold group-hover:text-ink"><ArrowUpRight className="h-5 w-5" /></span>
            <h3 className="font-display relative text-3xl leading-none md:text-4xl">{p.title}</h3>
            <p className="relative mt-3 max-w-xs text-sm leading-relaxed text-mist">{p.text}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
