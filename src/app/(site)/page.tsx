import Image from "next/image";
import Link from "next/link";
import { Cinematic } from "@/components/home/cinematic";
import { sitePhotos } from "@/lib/site-photos";
import { Dna, Egg, FlaskRound, Baby, MessageCircle } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { FarmGallery } from "@/components/home/farm-gallery";
import { BreedsRail } from "@/components/home/breeds-rail";
import { Paths } from "@/components/home/paths";
import { Credentials } from "@/components/site/credentials";
import { Process } from "@/components/home/process";
import { ParallaxBand } from "@/components/home/parallax-band";
import { TextReveal } from "@/components/motion/text-reveal";
import { CountUp } from "@/components/motion/count-up";
import { AnimalCard } from "@/components/site/animal-card";
import { brand } from "@/lib/brand";
import { whatsappLink } from "@/lib/site-content";
import { getSiteContent } from "@/server/site-content";
import { listAnimals, listBreeds } from "@/server/services";

const products = [
  { photo: sitePhotos.ejemplares, icon: Dna, title: "Ejemplares", text: "Toros, donadoras y novillas registradas, listas para su programa.", type: "ejemplar", span: "md:col-span-2 md:row-span-2" },
  { photo: sitePhotos.embriones, icon: Egg, title: "Embriones", text: "Grado 1, frescos o congelados, sexados a pedido.", type: "embrion", span: "" },
  { photo: sitePhotos.pajillas, icon: FlaskRound, title: "Pajillas", text: "Semen de toros probados con DEP publicadas.", type: "pajilla", span: "" },
  { photo: sitePhotos.preneces, icon: Baby, title: "Preñeces", text: "Receptoras con preñez confirmada: genética que llega ya en camino.", type: "prenez", span: "md:col-span-2" },
];

export default async function Home() {
  const [breeds, featured, available, content] = await Promise.all([
    listBreeds(),
    listAnimals({ publishedOnly: true, featured: true, limit: 6 }),
    listAnimals({ publishedOnly: true, status: "disponible", limit: 1 }),
    getSiteContent(),
  ]);
  const statValue = (s: (typeof content.stats)[number]) =>
    s.source === "breeds" ? breeds.length : s.source === "available" ? available.total : s.value;

  return (
    <>
      <Hero content={content.hero} />

      {/* Manifiesto */}
      <section className="mx-auto max-w-5xl px-5 py-28 md:px-8 md:py-44">
        <p className="eyebrow mb-8" data-reveal>Nuestra convicción</p>
        <TextReveal
          className="font-display text-[clamp(1.9rem,4.6vw,3.9rem)] leading-[1.12] font-light"
          text={content.manifesto}
        />
      </section>

      <Cinematic photo="manifiesto" eyebrow="Trópico colombiano" caption="Ganado que nace, crece y produce donde usted lo necesita." />

      {/* Cifras */}
      <section className="mx-auto mt-20 max-w-7xl px-5 md:mt-28 md:px-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2rem] border border-line bg-line md:grid-cols-4">
          {/* Editables en CRM → Configuración → Sitio web. */}
          {content.stats.map((s) => ({ n: statValue(s), s: s.suffix, label: s.label })).map((k) => (
            <div key={k.label} className="bg-ink p-6 md:p-10" data-reveal>
              <p className="font-display text-gold-gradient text-5xl md:text-7xl">
                <CountUp to={k.n} suffix={k.s} />
              </p>
              <p className="mt-3 text-sm text-mist">{k.label}</p>
            </div>
          ))}
        </div>
      </section>

      <FarmGallery />

      <BreedsRail breeds={breeds.filter((b) => b.featured || breeds.length <= 8)} />

      <ParallaxBand lines={content.band} />

      {/* Productos genéticos (bento) */}
      <section className="mx-auto max-w-7xl px-5 py-24 md:px-8 md:py-36">
        <p className="eyebrow" data-reveal>Qué ofrecemos</p>
        <h2 className="font-display mt-3 max-w-3xl text-4xl leading-[1.05] md:text-6xl" data-reveal>
          Cuatro formas de llevar <span className="italic text-gold">élite</span> a su hato.
        </h2>
        <div className="mt-12 grid auto-rows-[minmax(260px,auto)] gap-4 md:grid-cols-4">
          {products.map((p) => (
            <Link
              key={p.title}
              href={`/catalogo?tipo=${p.type}`}
              className={`group card grain relative flex flex-col justify-between overflow-hidden p-7 transition-all duration-700 ease-[var(--ease-apple)] hover:border-gold/30 active:scale-[0.985] ${p.span}`}
              data-reveal
            >
              <Image
                src={p.photo.src}
                alt={p.photo.alt}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover opacity-70 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:scale-[1.06]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/10" />
              <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-black/40 text-gold ring-1 ring-gold/30 backdrop-blur-md">
                <p.icon className="h-7 w-7" strokeWidth={1.4} />
              </span>
              <div className="relative mt-10">
                <h3 className="font-display text-3xl">{p.title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-mist">{p.text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Paths />

      <Process />

      <section className="mx-auto max-w-7xl px-5 pt-20 md:px-8" data-reveal><Credentials ica={content.ica} /></section>

      {/* Destacados */}
      {featured.items.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="eyebrow" data-reveal>Selección destacada</p>
              <h2 className="font-display mt-3 text-4xl md:text-6xl" data-reveal>Disponibles ahora</h2>
            </div>
            <Link href="/catalogo" className="btn btn-ghost btn-sm hidden md:inline-flex">Ver todo el catálogo</Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.items.map((a, i) => (
              <AnimalCard key={a.id} a={a} priority={i < 2} />
            ))}
          </div>
          <Link href="/catalogo" className="btn btn-ghost mt-8 w-full md:hidden">Ver todo el catálogo</Link>
        </section>
      )}

      {/* Llamado a la acción */}
      <section className="px-3 pb-24 md:px-8 md:pb-32">
        <div className="grain relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] border border-gold/20 px-6 py-20 text-center md:py-28">
          <Image src={sitePhotos.cierre.src} alt={sitePhotos.cierre.alt} fill sizes="100vw" className="object-cover opacity-55" />
          <div className="absolute inset-0 bg-[radial-gradient(80%_80%_at_50%_0%,rgba(200,161,90,0.25),transparent_60%),linear-gradient(180deg,rgba(7,7,7,0.55),rgba(7,7,7,0.92))]" />
          <div className="relative">
            <p className="eyebrow" data-reveal>{brand.name}</p>
            <h2 className="font-display mx-auto mt-4 max-w-3xl text-[clamp(2.4rem,6vw,5rem)] leading-[1.02]" data-reveal>
              {content.cta.title} <span className="text-gold-gradient italic">{content.cta.highlight}</span>
            </h2>
            <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row" data-reveal>
              <Link href="/contacto" className="btn btn-gold">Solicitar asesoría</Link>
              <a
                href={whatsappLink(content, "Hola, quiero información sobre su genética bovina.")}
                className="btn btn-ghost"
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
