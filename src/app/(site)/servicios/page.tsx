/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { PageBackdrop } from "@/components/media/page-backdrop";
import { Credentials } from "@/components/site/credentials";
import { InquiryForm } from "@/components/site/inquiry-form";
import { isService, services } from "@/lib/offer";
import { sitePhotos } from "@/lib/site-photos";
import { getSiteContent } from "@/server/site-content";

export const metadata = {
  title: "Servicios",
  description: "Central de donadoras, laboratorio de reproducción bovina, exportación y asesoría genética.",
};

export default async function Servicios({ searchParams }: PageProps<"/servicios">) {
  const [content, sp] = await Promise.all([getSiteContent(), searchParams]);
  const service = isService(sp.servicio) ? sp.servicio : undefined;
  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="seleccion" />
      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <p className="eyebrow animate-fade-up">Servicios</p>
        <h1 className="font-display mt-3 max-w-4xl text-5xl leading-[0.95] animate-fade-up md:text-7xl">
          De su mejor vaca, <span className="text-gold-gradient italic">una generación entera.</span>
        </h1>
        <p className="mt-6 max-w-xl text-mist animate-fade-up">Cuidamos la donadora, producimos el embrión y llevamos la genética a donde la necesitan.</p>
        <a href="#asesoria" className="btn btn-gold mt-8">Pedir asesoría <ArrowDown className="h-4 w-4" /></a>
        <div className="mt-14 md:mt-20"><Credentials ica={content.ica} /></div>
      </section>

      {/* Tarjetas que se apilan al bajar */}
      <section className="mx-auto mt-20 max-w-7xl px-3 md:mt-32 md:px-8">
        {services.map((s, i) => {
          const photo = sitePhotos[s.photo];
          return (
            <article
              key={s.key}
              id={s.key}
              className="sticky mb-6 flex min-h-[calc(100svh-13rem)] flex-col justify-end overflow-hidden rounded-[2rem] border border-white/10 bg-coal p-6 shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.9)] md:min-h-[calc(100svh-10rem)] md:p-12"
              style={{ top: `calc(var(--safe-top) + ${4.5 + i * 0.75}rem)` }}
            >
              <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1280px) 1216px, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/10" />
              <div className="relative">
                <h2 className="font-display max-w-3xl text-4xl leading-none md:text-7xl">{s.title}</h2>
                <p className="mt-3 max-w-xl text-ivory/85 md:text-lg">{s.lead}</p>
                <ul className={`mt-6 grid gap-x-8 gap-y-3 border-t border-white/15 pt-5 sm:grid-cols-2 ${s.items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                  {s.items.map(([t, d]) => (
                    <li key={t}>
                      <p className="text-sm font-semibold text-gold-soft">{t}</p>
                      <p className="mt-0.5 text-[0.8rem] leading-snug text-mist md:text-sm">{d}</p>
                    </li>
                  ))}
                </ul>
                <Link href={s.key === "central" ? "/donadoras/ofrecer" : `/servicios?servicio=${s.key}#asesoria`} className="btn btn-ghost btn-sm mt-6 bg-black/40">{s.cta}</Link>
              </div>
            </article>
          );
        })}
      </section>

      {content.countries.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pt-24 md:px-8 md:pt-36">
          <h2 className="font-display max-w-3xl text-4xl leading-[1.05] md:text-6xl" data-reveal>Hasta dónde <span className="text-gold italic">hemos llegado</span></h2>
          <ul className="font-display mt-10 flex flex-wrap gap-x-8 gap-y-2 text-3xl text-mist md:text-5xl" data-reveal>
            {content.countries.map((c) => <li key={c} className="transition-colors duration-500 hover:text-gold">{c}</li>)}
          </ul>
        </section>
      )}

      {content.team.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pt-24 md:px-8 md:pt-36">
          <h2 className="font-display text-4xl leading-[1.05] md:text-6xl" data-reveal>Quiénes le atienden</h2>
          <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {content.team.map((m, i) => (
              <li key={i} data-reveal>
                <div className="grid aspect-[4/5] place-items-center overflow-hidden rounded-3xl border border-line bg-graphite">
                  {m.photo ? <img src={m.photo} alt={m.name} loading="lazy" className="h-full w-full object-cover" /> : <span className="font-display text-6xl text-gold/50">{m.name.slice(0, 1)}</span>}
                </div>
                <p className="mt-3 font-medium">{m.name}</p>
                <p className="text-sm text-mist">{m.role}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="asesoria" className="mx-auto grid max-w-7xl scroll-mt-24 gap-10 px-5 py-24 md:px-8 md:py-36 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div>
          <h2 className="font-display text-4xl leading-[1.05] md:text-6xl">Cuéntenos <span className="text-gold-gradient italic">su caso.</span></h2>
          <p className="mt-5 max-w-md text-mist">Díganos dónde está su finca y qué quiere lograr. Un asesor le responde con una propuesta.</p>
        </div>
        <div className="card p-6 md:p-10"><InquiryForm key={service ?? "todos"} full service={service} /></div>
      </section>
    </div>
  );
}
