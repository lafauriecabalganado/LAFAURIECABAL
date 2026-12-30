import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { AnimalForm } from "@/components/admin/animal-form";
import { AnimalHistory } from "@/components/admin/animal-history";
import { PageHeader } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/crud";
import { deleteAnimalAction } from "@/app/admin/actions";
import { getAnimal, listBreeds } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Editar bovino" };

export default async function EditAnimal({ params }: PageProps<"/admin/bovinos/[id]">) {
  const user = await requireUser("vendedor");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [animal, breeds] = await Promise.all([getAnimal(id), listBreeds()]);
  if (!animal) notFound();
  return (
    <>
      <PageHeader
        title={animal.name}
        subtitle={`${animal.breed.name} · ${animal.registration ?? "sin registro"}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/bovinos/${animal.id}/ficha`} className="btn btn-gold btn-sm"><FileText className="h-4 w-4" /> Ficha de registro</Link>
            <Link href={`/catalogo/${animal.slug}`} target="_blank" className="btn btn-ghost btn-sm"><ExternalLink className="h-4 w-4" /> Ver en web</Link>
            {hasRole(user, "admin") && (
              <DeleteButton action={deleteAnimalAction} id={animal.id} name={animal.name} back="/admin/bovinos" detail="Si tiene ventas no se borra: se oculta de la página y conserva su historial. Si no tiene, se borra definitivamente con su hoja de vida." />
            )}
          </div>
        }
      />
      <AnimalForm breeds={breeds} animal={animal} />
      {animal.productType === "ejemplar" && <AnimalHistory animalId={animal.id} />}
    </>
  );
}
