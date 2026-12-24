import "server-only";
import type { Animal, Breed } from "@/db/schema";
import type { Registry } from "@/lib/registry";
import { siteUrl } from "@/lib/brand";

/** Datos del registro sin los nombres de criador y propietario ni la marca (solo uso interno). */
function publicRegistry(r: Registry): Registry {
  const rest = { ...r };
  for (const k of ["breeder", "owner", "brandImage", "brandPlace"] as const) delete rest[k];
  return rest;
}

/** Representación pública de un bovino (sin campos internos). */
export function publicAnimal(a: Animal & { breed?: Pick<Breed, "name" | "slug"> | null }) {
  return {
    id: a.id,
    slug: a.slug,
    url: `${siteUrl}/catalogo/${a.slug}`,
    name: a.name,
    registration: a.registration,
    breed: a.breed ? { name: a.breed.name, slug: a.breed.slug } : null,
    sex: a.sex,
    category: a.category,
    productType: a.productType,
    status: a.status,
    birthDate: a.birthDate,
    color: a.color,
    weightKg: a.weightKg == null ? null : Number(a.weightKg),
    pedigree: {
      sire: { name: a.sireName, registration: a.sireRegistration },
      dam: { name: a.damName, registration: a.damRegistration },
    },
    registry: publicRegistry(a.asocebu),
    dep: a.dep,
    priceCop: a.priceCop,
    units: a.units,
    location: a.location,
    description: a.description,
    photos: a.photos.map((p) => (p.startsWith("/") ? `${siteUrl}${p}` : p)),
    videos: (a.videos ?? []).map((v) => (v.startsWith("/") ? `${siteUrl}${v}` : v)),
    featured: a.featured,
    updatedAt: a.updatedAt,
  };
}

/** Representación interna (API con llave): incluye campos administrativos. */
export function internalAnimal(a: Parameters<typeof publicAnimal>[0]) {
  return { ...publicAnimal(a), asocebu: a.asocebu, traceId: a.traceId, eid: a.eid, published: a.published, createdAt: a.createdAt };
}
