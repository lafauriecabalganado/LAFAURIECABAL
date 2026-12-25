import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/brand";
import { listAnimals, listBreeds } from "@/server/services";

// Se genera en cada petición para reflejar el inventario actual.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [breeds, animals] = await Promise.all([listBreeds(), listAnimals({ publishedOnly: true, limit: 1000 })]);
  const fixed = ["", "/catalogo", "/donadoras", "/donadoras/ofrecer", "/servicios", "/razas", "/contacto", "/desarrolladores", "/privacidad", "/cookies", "/creditos"].map((p) => ({
    url: `${siteUrl}${p}`,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.7,
  }));
  return [
    ...fixed,
    ...breeds.map((b) => ({ url: `${siteUrl}/razas/${b.slug}`, lastModified: b.updatedAt, priority: 0.6 })),
    ...animals.items.map((a) => ({ url: `${siteUrl}/catalogo/${a.slug}`, lastModified: a.updatedAt, priority: 0.8 })),
  ];
}
