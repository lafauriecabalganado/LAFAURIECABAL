import { notFound } from "next/navigation";
import { BreedForm } from "@/components/admin/breed-form";
import { PageHeader } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/crud";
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
        action={<DeleteButton action={deleteBreedAction} id={b.id} name={b.name} back="/admin/razas" detail="Solo se puede borrar si no tiene bovinos. No se puede deshacer." />}
      />
      <BreedForm breed={b} />
    </>
  );
}
