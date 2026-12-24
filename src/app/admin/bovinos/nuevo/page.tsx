import { AnimalForm } from "@/components/admin/animal-form";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { listBreeds, registryDefaults } from "@/server/services";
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
  const [breeds, defaults] = await Promise.all([listBreeds(), registryDefaults()]);
  return (
    <>
      <PageHeader title={type ? `Publicar ${labels.productType[type].toLowerCase()}` : "Registrar bovino"} subtitle="Complete la ficha, suba fotos y marque «Publicado en la web»." />
      <AnimalForm breeds={breeds} defaultType={type} defaultEid={eid} defaultTrace={codigo} registryDefaults={defaults} />
    </>
  );
}
