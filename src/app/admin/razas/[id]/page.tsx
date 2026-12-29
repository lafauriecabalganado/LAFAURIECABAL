import { notFound } from "next/navigation";
import { BreedForm } from "@/components/admin/breed-form";
import { PageHeader } from "@/components/admin/ui";
import { BreedRecords } from "@/components/admin/breed-delete";
import { DeleteButton } from "@/components/admin/crud";
import { deleteBreedAction } from "@/app/admin/actions";
import { breedRecords, getBreed, listBreeds } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar raza" };

export default async function EditBreed({ params }: PageProps<"/admin/razas/[id]">) {
  await requireUser("admin");
  const { id } = await params;
  const b = /^[0-9a-f-]{36}$/.test(id) ? await getBreed(id) : null;
  if (!b) notFound();
  const [records, breeds] = await Promise.all([breedRecords(b.id).then((m) => m.get(b.id)), listBreeds()]);
  return (
    <>
      <PageHeader
        title={b.name}
        action={<DeleteButton action={deleteBreedAction} id={b.id} name={b.name} back="/admin/razas" detail="Desaparece de la página y del catálogo. No se puede deshacer.">{records && <BreedRecords records={records} others={breeds.filter((x) => x.id !== b.id).map(({ id, name }) => ({ id, name }))} />}</DeleteButton>}
      />
      <BreedForm breed={b} />
    </>
  );
}
