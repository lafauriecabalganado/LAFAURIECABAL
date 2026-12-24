import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MapPin, ShieldCheck, MessageCircle } from "lucide-react";
import { AnimalVisual } from "@/components/site/animal-visual";
import { InquiryForm } from "@/components/site/inquiry-form";
import { Pedigree } from "@/components/site/pedigree";
import { VideoReel } from "@/components/site/video-reel";
import { TrackView } from "@/components/site/analytics";
import { ageFrom, depLabels, formatCop, formatDate, labels } from "@/lib/format";
import { evalRows, evalTraits, pedigreeOf, registryFlags, type EvalKey, type EvalRow } from "@/lib/registry";
import { brand, siteUrl } from "@/lib/brand";
import { whatsappLink } from "@/lib/site-content";
import { getSiteContent } from "@/server/site-content";
import { getAnimal } from "@/server/services";

export async function generateMetadata({ params }: PageProps<"/catalogo/[slug]">): Promise<Metadata> {
  const a = await getAnimal((await params).slug, { publishedOnly: true });
  if (!a) return { title: "No encontrado" };
  return {
    title: `${a.name} · ${a.breed.name}`,
    description: a.description ?? `${labels.productType[a.productType]} ${a.breed.name} disponible en ${brand.name}.`,
    openGraph: { images: a.photos[0] ? [a.photos[0]] : undefined },
  };
}

/** Escala de referencia para dibujar barras de DEP (valor absoluto). */
const depScale: Record<string, number> = { pesoNacer: 3, pesoDestete: 25, peso18m: 40, circunferenciaEscrotal: 2.5, leche: 500, areaOjoLomo: 5 };

export default async function AnimalPage({ params }: PageProps<"/catalogo/[slug]">) {
  const [a, site] = await Promise.all([getAnimal((await params).slug, { publishedOnly: true }), getSiteContent()]);
  if (!a) notFound();

  const reg = a.asocebu;
  const evaluated = (Object.keys(evalTraits) as EvalKey[]).filter((k) => Object.values(reg.evaluation?.[k] ?? {}).some(Boolean));
  const facts = [
    ["Raza", a.breed.name],
    ["Categoría", labels.category[a.category]],
    ["Sexo", labels.sex[a.sex]],
    ["Nacimiento", a.birthDate ? `${formatDate(a.birthDate)} (${ageFrom(a.birthDate)})` : null],
    ["Peso", a.weightKg ? `${Number(a.weightKg)} kg` : null],
    ["Color", a.color],
    ["Registro", a.registration],
    ["Número", reg.number],
    ["Fecha de registro", reg.registeredOn ? formatDate(reg.registeredOn) : null],
    ["Tipo de animal", reg.animalType],
    ["Pruebas", (Object.keys(registryFlags) as (keyof typeof registryFlags)[]).filter((k) => reg[k]).map((k) => registryFlags[k]).join(" · ")],
    ["Unidades", a.units != null ? String(a.units) : null],
  ].filter(([, v]) => v) as [string, string][];

  const deps = Object.entries(a.dep).filter(([k]) => k in depLabels);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: a.name,
    description: a.description,
    brand: { "@type": "Brand", name: brand.name },
    category: `${a.breed.name} · ${labels.productType[a.productType]}`,
    image: a.photos.map((p) => (p.startsWith("/") ? `${siteUrl}${p}` : p)),
    offers: a.priceCop
      ? { "@type": "Offer", priceCurrency: "COP", price: a.priceCop, availability: a.status === "disponible" ? "https://schema.org/InStock" : "https://schema.org/SoldOut" }
      : undefined,
  };

  return (
    <div className="pb-tabbar pt-[calc(var(--safe-top)+4.5rem)] md:pt-28">
      <TrackView type="animal_view" id={a.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <Link href="/catalogo" className="inline-flex items-center gap-1 text-sm text-mist hover:text-ivory">
          <ChevronLeft className="h-4 w-4" /> Catálogo
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          {/* Galería */}
          <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
            <AnimalVisual
              photo={a.photos[0]}
              name={a.name}
              registration={a.registration}
              accent={a.breed.accent}
              productType={a.productType}
              breedPhoto={a.breed.imageUrl}
              sizes="(min-width: 1024px) 55vw, 100vw"
              className="aspect-[4/3.6] rounded-[2rem] animate-fade-up"
              priority
            />
            {a.photos.length > 1 && (
              <div className="no-scrollbar flex gap-3 overflow-x-auto">
                {a.photos.slice(1).map((p) => (
                  <AnimalVisual key={p} photo={p} name={a.name} className="h-24 w-32 shrink-0 rounded-2xl" />
                ))}
              </div>
            )}
            <VideoReel videos={a.videos ?? []} name={a.name} />
          </div>

          {/* Información */}
          <div className="animate-fade-up">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/razas/${a.breed.slug}`} className="chip !text-gold">{a.breed.name}</Link>
              <span className="chip">{labels.productType[a.productType]}</span>
              <span className="chip">{labels.status[a.status]}</span>
            </div>
            <h1 className="font-display mt-4 text-5xl leading-[0.95] md:text-6xl">{a.name}</h1>
            {a.location && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-mist">
                <MapPin className="h-4 w-4" /> {a.location}
              </p>
            )}
            <div className="mt-6 flex items-end gap-3">
              <span className="font-display text-gold-gradient text-4xl">{formatCop(a.priceCop)}</span>
              {(a.productType === "pajilla" || a.productType === "embrion") && <span className="pb-1 text-sm text-mist">por unidad</span>}
            </div>
            {a.description && <p className="mt-6 leading-relaxed text-mist">{a.description}</p>}

            <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line">
              {facts.map(([k, v]) => (
                <div key={k} className="bg-ink p-4 last:odd:col-span-2">
                  <dt className="text-[0.65rem] tracking-widest text-dim uppercase">{k}</dt>
                  <dd className="mt-1 font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            {/* Pedigrí */}
            {(a.sireName || a.damName) && (
              <section className="mt-10">
                <h2 className="eyebrow">Genealogía</h2>
                <Pedigree nodes={pedigreeOf(a)} />
              </section>
            )}

            {/* Evaluación genética y ferias (certificado Asocebú) */}
            {(evaluated.length > 0 || reg.igt) && (
              <section className="mt-10">
                <h2 className="eyebrow">Evaluación genética{reg.igt ? ` · I.G.T. ${reg.igt}` : ""}</h2>
                {evaluated.length > 0 && (
                  <div className="card mt-4 overflow-x-auto p-5">
                    <table className="w-full min-w-[400px] text-sm tabular-nums">
                      <thead><tr className="text-left text-xs text-dim"><th className="pb-2 font-medium">Medida</th>{Object.values(evalRows).map((l) => <th key={l} className="pb-2 text-right font-medium">{l}</th>)}</tr></thead>
                      <tbody>
                        {evaluated.map((k) => (
                          <tr key={k} className="border-t border-line"><th className="py-2 text-left font-normal text-mist">{evalTraits[k]}</th>{(Object.keys(evalRows) as EvalRow[]).map((f) => <td key={f} className="py-2 text-right">{reg.evaluation?.[k]?.[f] ?? "—"}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
            {(reg.shows?.length ?? 0) > 0 && (
              <section className="mt-10">
                <h2 className="eyebrow">Ferias y exposiciones</h2>
                <ul className="card mt-4 divide-y divide-line px-5">
                  {reg.shows!.map((s, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                      <span>{[s.name, s.city].filter(Boolean).join(", ")}<span className="block text-xs text-mist">{[s.competition, s.date && formatDate(s.date)].filter(Boolean).join(" · ")}</span></span>
                      <span className="shrink-0 font-semibold text-gold">{s.place}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* DEP */}
            {deps.length > 0 && (
              <section className="mt-10">
                <h2 className="eyebrow">DEP · Diferencias esperadas de progenie</h2>
                <div className="card mt-4 space-y-4 p-5">
                  {deps.map(([k, v]) => {
                    const pct = Math.min(100, (Math.abs(v as number) / (depScale[k] ?? 10)) * 100);
                    return (
                      <div key={k}>
                        <div className="flex justify-between text-sm">
                          <span className="text-mist">{depLabels[k].label}</span>
                          <span className="font-semibold tabular-nums">
                            {(v as number) > 0 ? "+" : ""}
                            {v} {depLabels[k].unit}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                          <div className="h-full rounded-full bg-gradient-to-r from-gold-deep via-gold to-gold-soft" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                  {a.dep.precision != null && (
                    <p className="text-xs text-dim">Precisión de la evaluación: {Math.round(a.dep.precision * 100)} %</p>
                  )}
                </div>
              </section>
            )}

            <p className="mt-8 flex items-center gap-2 text-xs text-mist">
              <ShieldCheck className="h-4 w-4 text-gold" /> Registro genealógico, certificados sanitarios y trazabilidad ICA incluidos.
            </p>

            <section id="solicitar" className="mt-10 scroll-mt-24">
              <h2 className="font-display text-3xl">Solicitar información</h2>
              <p className="mt-2 mb-6 text-sm text-mist">Reciba ficha técnica, fotos y video del ejemplar.</p>
              <InquiryForm animalId={a.id} animalName={a.name} />
              <a
                href={whatsappLink(site, `Hola, me interesa ${a.name} (${siteUrl}/catalogo/${a.slug})`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost mt-3 w-full"
              >
                <MessageCircle className="h-4 w-4" /> Preguntar por WhatsApp
              </a>
            </section>
          </div>
        </div>
      </div>
      <div className="h-24" />
    </div>
  );
}
