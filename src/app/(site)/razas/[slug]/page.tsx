import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { breedPhotoCredits, breedPhotoFocus } from "@/lib/photo-credits";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { AnimalCard } from "@/components/site/animal-card";
import { TrackView } from "@/components/site/analytics";
import { DnaHelix } from "@/components/motion/dna-helix";
import { labels } from "@/lib/format";
import { getBreedBySlug, listAnimals } from "@/server/services";

export async function generateMetadata({ params }: PageProps<"/razas/[slug]">): Promise<Metadata> {
  const b = await getBreedBySlug((await params).slug);
  return b ? { title: b.name, description: b.summary ?? undefined } : { title: "No encontrado" };
}

export default async function BreedPage({ params }: PageProps<"/razas/[slug]">) {
  const b = await getBreedBySlug((await params).slug);
  if (!b) notFound();
  const animals = await listAnimals({ breed: b.id, publishedOnly: true, limit: 12 });

  return (
    <div className="pb-tabbar">
      <TrackView type="breed_view" id={b.id} />
      <section
        className="relative flex min-h-[78svh] items-end overflow-hidden pt-[calc(var(--safe-top)+5rem)]"
        style={{ background: `radial-gradient(80% 70% at 85% 10%, ${b.accent}40, transparent 60%), #070707` }}
      >
        {b.imageUrl ? (
          <>
            <Image src={b.imageUrl} alt={`Raza ${b.name}`} fill priority sizes="100vw" style={breedPhotoFocus(b.imageUrl)} className="animate-[fade-up_1.6s_var(--ease-out-expo)_both] object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,7,7,0.92)_0%,rgba(7,7,7,0.55)_55%,rgba(7,7,7,0.25)_100%)]" />
          </>
        ) : (
          <DnaHelix className="absolute inset-0 h-full w-full opacity-60" />
        )}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
        <div className="relative mx-auto w-full max-w-7xl px-5 pb-14 md:px-8">
          <Link href="/razas" className="inline-flex items-center gap-1 text-sm text-mist hover:text-ivory">
            <ChevronLeft className="h-4 w-4" /> Razas
          </Link>
          <p className="eyebrow mt-8 animate-fade-up">{labels.aptitude[b.aptitude]} · {b.origin}</p>
          <h1 className="font-display mt-3 text-[clamp(3.2rem,10vw,8rem)] leading-[0.9] animate-fade-up">{b.name}</h1>
          <p className="mt-5 max-w-xl text-lg text-mist animate-fade-up">{b.summary}</p>
        </div>
      </section>

      {breedPhotoCredits[b.slug] && (
        <p className="mx-auto max-w-7xl px-5 pt-3 text-[0.65rem] text-dim md:px-8">
          Foto de referencia: {breedPhotoCredits[b.slug].author} ·{" "}
          {breedPhotoCredits[b.slug].licenseUrl ? (
            <a href={breedPhotoCredits[b.slug].licenseUrl!} target="_blank" rel="noopener noreferrer license" className="underline-offset-2 hover:underline">{breedPhotoCredits[b.slug].license}</a>
          ) : (
            breedPhotoCredits[b.slug].license
          )}{" "}
          · <a href={breedPhotoCredits[b.slug].source} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">Wikimedia Commons</a>
        </p>
      )}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        {b.description && <p className="font-display max-w-3xl text-2xl leading-snug text-ivory/85 md:text-3xl" data-reveal>{b.description}</p>}
        <h2 className="font-display mt-16 text-4xl" data-reveal>Disponibles en {b.name}</h2>
        {animals.items.length ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {animals.items.map((a) => <AnimalCard key={a.id} a={a} />)}
          </div>
        ) : (
          <p className="mt-6 text-mist">
            Por ahora no hay inventario publicado. <Link href="/contacto" className="text-gold">Consúltenos</Link>: trabajamos por encargo.
          </p>
        )}
      </section>
      <div className="h-16" />
    </div>
  );
}
