import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { BreedForm } from "@/components/admin/breed-form";
import { PageHeader } from "@/components/admin/ui";
import { Submit } from "@/components/admin/submit";
import { deleteBreedAction } from "@/app/admin/actions";
import { getBreed } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar raza" };

export default async function EditBreed({ params }: PageProps<"/admin/razas/[id]">) {
  await requireUser("admin");
  const { id } = await params;
  const b = /^[0-9a-f-]{36}$/.test(id) ? await getBreed(id) : null;
  if (!b) notFound();
  return (
    <>
      <PageHeader
        title={b.name}
        action={
          <form action={deleteBreedAction}>
            <input type="hidden" name="id" value={b.id} />
            <Submit className="btn-danger btn-sm" confirm="¿Eliminar esta raza? Solo es posible si no tiene bovinos."><Trash2 className="h-4 w-4" /> Eliminar</Submit>
          </form>
        }
      />
      <BreedForm breed={b} />
    </>
  );
}
