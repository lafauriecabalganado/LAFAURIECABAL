import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { Check } from "lucide-react";
import { PageBackdrop } from "@/components/media/page-backdrop";
import { AnimalCard } from "@/components/site/animal-card";
import { goalKeys, goals } from "@/lib/offer";
import { breedPhotoFocus } from "@/lib/photo-credits";
import { sitePhotos } from "@/lib/site-photos";
import { donorCounts, listAnimals, listBreeds } from "@/server/services";

export const metadata = {
  title: "Donadoras",
  description: "Encuentre donadoras por producción: leche, carne o doble propósito, y luego por raza.",
};

const plural = (n: number) => (n === 1 ? "1 donadora" : `${n} donadoras`);

/** Catálogo guiado: producción → raza → donadoras. Cada paso es un enlace, así que funciona sin JavaScript. */
export default async function Donadoras({ searchParams }: PageProps<"/donadoras">) {
  const sp = await searchParams;
  const goal = goalKeys.find((g) => g === sp.objetivo);
  const [breeds, counts] = await Promise.all([listBreeds(), donorCounts()]);
  const options = goal ? breeds.filter((b) => b.aptitude === goal) : [];
  const breed = options.find((b) => b.slug === sp.raza);
  const donors = goal
    ? await listAnimals({ publishedOnly: true, category: "donadora", productType: "ejemplar", aptitude: goal, breed: breed?.id, limit: 60 })
    : null;
  const totalFor = (g: string) => breeds.filter((b) => b.aptitude === g).reduce((n, b) => n + (counts[b.id] ?? 0), 0);

  const steps = [
    { label: "Producción", value: goal && goals[goal].label, href: "/donadoras" },
    { label: "Raza", value: breed?.name, href: `/donadoras?objetivo=${goal}` },
    { label: "Donadoras", value: undefined, href: undefined },
  ];
  const current = !goal ? 0 : breed ? 2 : 1;

  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="ejemplares" />
      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <p className="eyebrow">Donadoras</p>
        <h1 className="font-display mt-3 max-w-4xl text-5xl leading-[0.95] md:text-7xl">
          {!goal ? <>¿Qué quiere <span className="text-gold-gradient italic">producir?</span></> : !breed ? <>¿Con qué <span className="text-gold-gradient italic">raza?</span></> : <>Donadoras <span className="text-gold-gradient italic">{breed.name}</span></>}
        </h1>

        <ol className="mt-8 flex flex-wrap items-center gap-2 text-sm">
          {steps.map((s, i) => {
            const chip = (
              <span className={clsx("chip !px-3.5 !py-2", i === current && "!border-gold/50 !text-gold", i > current && "opacity-50")}>
                {s.value ? <Check className="h-3.5 w-3.5 text-gold" /> : <span className="tabular-nums">{i + 1}</span>} {s.value ?? s.label}
              </span>
            );
            return <li key={s.label} aria-current={i === current ? "step" : undefined}>{s.value && s.href ? <Link href={s.href} scroll={false} aria-label={`Cambiar ${s.label.toLowerCase()}: ${s.value}`}>{chip}</Link> : chip}</li>;
          })}
        </ol>

        {!goal && (
          <div className="mt-10 grid gap-4 animate-fade-up md:grid-cols-3">
            {goalKeys.map((k) => (
              <Link key={k} href={`/donadoras?objetivo=${k}`} scroll={false} className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[2rem] border border-line p-7 transition-all duration-700 ease-[var(--ease-apple)] hover:-translate-y-1 hover:border-gold/40 active:scale-[0.985] md:min-h-[440px]">
                <Image src={sitePhotos[goals[k].photo].src} alt={sitePhotos[goals[k].photo].alt} fill priority sizes="(min-width: 768px) 33vw, 100vw" className="object-cover opacity-80 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:scale-[1.06]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <h2 className="font-display relative text-4xl leading-none md:text-5xl">{goals[k].label}</h2>
                <p className="relative mt-3 text-sm text-mist">{goals[k].text}</p>
                <p className="relative mt-3 text-xs text-gold">{totalFor(k) ? plural(totalFor(k)) : "Ver razas"}</p>
              </Link>
            ))}
          </div>
        )}

        {goal && !breed && (
          <div key={goal} className="mt-10 grid gap-4 animate-fade-up sm:grid-cols-2 lg:grid-cols-4">
            {options.map((b) => (
              <Link key={b.id} href={`/donadoras?objetivo=${goal}&raza=${b.slug}`} scroll={false} className="group relative flex min-h-[220px] flex-col justify-end overflow-hidden rounded-3xl border border-line p-5 transition-all duration-700 ease-[var(--ease-apple)] hover:-translate-y-1 hover:border-gold/40 active:scale-[0.985] md:min-h-[320px]" style={{ background: `radial-gradient(110% 80% at 100% 0%, ${b.accent}38, transparent 60%), #111` }}>
                {b.imageUrl && <Image src={b.imageUrl} alt={`Raza ${b.name}`} style={breedPhotoFocus(b.imageUrl)} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover opacity-80 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:scale-[1.06]" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <h2 className="font-display relative text-2xl leading-tight">{b.name}</h2>
                <p className="relative mt-1 text-xs text-gold">{counts[b.id] ? plural(counts[b.id]) : "Consultar"}</p>
              </Link>
            ))}
          </div>
        )}

        {goal && donors && donors.items.length > 0 && (
          <div key={breed?.id ?? "todas"} className="mt-14 animate-fade-up">
            {!breed && <h2 className="font-display text-3xl">Todas las donadoras de razas {goal === "doble_proposito" ? "de doble propósito" : goal === "leche" ? "lecheras" : "de carne"}</h2>}
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{donors.items.map((a) => <AnimalCard key={a.id} a={a} />)}</div>
          </div>
        )}
        {breed && donors?.items.length === 0 && (
          <div className="card mt-10 p-8 text-center animate-fade-up md:p-12">
            <p className="font-display text-2xl">Aún no hay donadoras {breed.name} publicadas</p>
            <p className="mx-auto mt-2 max-w-md text-mist">Díganos qué busca y le contamos qué tenemos, o mire otros animales y productos de esta raza.</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/servicios?servicio=compra#asesoria" className="btn btn-gold">Preguntar por una</Link>
              <Link href={`/catalogo?raza=${breed.slug}`} className="btn btn-ghost">Ver todo en {breed.name}</Link>
            </div>
          </div>
        )}

        <div className="relative mt-20 overflow-hidden rounded-[2rem] border border-gold/20 p-8 md:p-14">
          <Image src={sitePhotos.seleccion.src} alt="" fill sizes="100vw" className="object-cover opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent" />
          <div className="relative max-w-xl">
            <h2 className="font-display text-3xl leading-tight md:text-5xl">¿Tiene una donadora de este nivel?</h2>
            <p className="mt-3 text-mist">Ofrézcala para vender o para producir embriones con nosotros.</p>
            <Link href="/donadoras/ofrecer" className="btn btn-gold mt-6">Ofrecer mi donadora</Link>
          </div>
        </div>
      </section>
      <div className="h-24" />
    </div>
  );
}
