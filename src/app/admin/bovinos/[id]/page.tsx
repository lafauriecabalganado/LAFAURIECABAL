import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText, Trash2 } from "lucide-react";
import { AnimalForm } from "@/components/admin/animal-form";
import { PageHeader } from "@/components/admin/ui";
import { Submit } from "@/components/admin/submit";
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
              <form action={deleteAnimalAction}>
                <input type="hidden" name="id" value={animal.id} />
                <Submit className="btn-danger btn-sm" confirm="¿Eliminar este bovino? Si tiene ventas, se archivará.">
                  <Trash2 className="h-4 w-4" /> Eliminar
                </Submit>
              </form>
            )}
          </div>
        }
      />
      <AnimalForm breeds={breeds} animal={animal} />
    </>
  );
}
