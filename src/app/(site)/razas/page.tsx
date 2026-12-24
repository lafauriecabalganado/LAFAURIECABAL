import { breedPhotoFocus } from "@/lib/photo-credits";
import { PageBackdrop } from "@/components/media/page-backdrop";
import Image from "next/image";
import Link from "next/link";
import { labels } from "@/lib/format";
import { listBreeds } from "@/server/services";

export const metadata = { title: "Razas", description: "Razas cebuinas, lecheras tropicales y criollas colombianas en nuestro programa genético." };

export default async function Razas() {
  const breeds = await listBreeds();
  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="razas" />
      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <p className="eyebrow animate-fade-up">Razas</p>
        <h1 className="font-display mt-3 max-w-3xl text-5xl leading-[0.95] animate-fade-up md:text-7xl">
          Adaptadas al trópico. <span className="text-mist">Probadas en Colombia.</span>
        </h1>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {breeds.map((b, i) => (
            <Link
              key={b.id}
              href={`/razas/${b.slug}`}
              data-reveal
              className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[2rem] border border-line p-7 transition-all duration-700 ease-[var(--ease-apple)] hover:-translate-y-1 hover:border-gold/40 active:scale-[0.985]"
              style={{ background: `radial-gradient(110% 80% at 100% 0%, ${b.accent}38, transparent 60%), linear-gradient(170deg, #191816, #0b0b0a)` }}
            >
              {b.imageUrl && (
                <>
                  <Image style={breedPhotoFocus(b.imageUrl)} src={b.imageUrl} alt={`Raza ${b.name}`} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover opacity-75 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:scale-[1.06]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/5" />
                </>
              )}
              <span className="font-display pointer-events-none absolute -right-3 -bottom-8 text-[9rem] leading-none text-white/[0.04]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="relative flex items-center justify-between">
                <span className="chip !bg-black/40 backdrop-blur">{labels.aptitude[b.aptitude]}</span>
                <span className="text-xs text-mist">{b.available} {b.available === 1 ? "disponible" : "disponibles"}</span>
              </div>
              <div className="relative">
                <p className="text-xs text-gold">{b.origin}</p>
                <h2 className="font-display mt-2 text-4xl leading-none">{b.name}</h2>
                <p className="mt-3 text-sm leading-relaxed text-mist">{b.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <div className="h-24" />
    </div>
  );
}
