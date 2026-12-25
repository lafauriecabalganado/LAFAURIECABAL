import { AnimalForm } from "@/components/admin/animal-form";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { getInquiry, listBreeds, registryDefaults } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nuevo bovino" };

type ProductType = keyof typeof labels.productType;

export default async function NewAnimal({ searchParams }: PageProps<"/admin/bovinos/nuevo">) {
  await requireUser("vendedor");
  const sp = await searchParams;
  const tipo = sp.tipo;
  // Desde un lector: ?eid=170000123456789 (chip) o ?codigo=… (código de barras / chapeta)
  const eid = typeof sp.eid === "string" && /^\d{15}$/.test(sp.eid) ? sp.eid : undefined;
  const codigo = typeof sp.codigo === "string" ? sp.codigo.slice(0, 40) : undefined;
  const type = typeof tipo === "string" && tipo in labels.productType ? (tipo as ProductType) : undefined;
  // Desde una consulta: ?consulta=<id> trae los datos de la donadora ofrecida por otra finca.
  const consulta = typeof sp.consulta === "string" && /^[0-9a-f-]{36}$/.test(sp.consulta) ? sp.consulta : undefined;
  const [breeds, defaults, inquiry] = await Promise.all([listBreeds(), registryDefaults(), consulta ? getInquiry(consulta) : undefined]);
  const offer = inquiry?.details;
  const draft = offer
    ? {
        name: offer.animalName, breedId: offer.breedId ?? undefined, sex: "hembra" as const, category: "donadora" as const, published: false,
        registration: offer.registration ?? null, birthDate: offer.birthDate ?? null, location: [inquiry.company, inquiry.city].filter(Boolean).join(", ") || null,
      }
    : undefined;
  const registry = offer ? { number: offer.number ?? undefined, owner: [inquiry.name, inquiry.company, inquiry.city].filter(Boolean).join(" - ") } : defaults;
  return (
    <>
      <PageHeader title={type ? `Publicar ${labels.productType[type].toLowerCase()}` : "Registrar bovino"} subtitle={offer ? `Donadora ofrecida por ${inquiry.name}. Queda sin publicar hasta que usted la marque.` : "Complete la ficha, suba fotos y marque «Publicado en la web»."} />
      <AnimalForm breeds={breeds} defaultType={type} defaultEid={eid} defaultTrace={codigo} registryDefaults={registry} draft={draft} />
    </>
  );
}
