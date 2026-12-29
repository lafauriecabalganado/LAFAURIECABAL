import { notFound } from "next/navigation";
import { deleteInquiryAction } from "@/app/admin/actions";
import { DeleteButton } from "@/components/admin/crud";
import { InquiryForm } from "@/components/admin/inquiry-form";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import { getInquiry } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Editar consulta" };

export default async function EditInquiry({ params }: PageProps<"/admin/consultas/[id]">) {
  const user = await requireUser("vendedor");
  const { id } = await params;
  const q = /^[0-9a-f-]{36}$/.test(id) ? await getInquiry(id) : null;
  if (!q) notFound();
  return (
    <>
      <PageHeader title={q.name} subtitle={`Llegó el ${formatDateTime(q.createdAt)}`} action={hasRole(user, "admin") && <DeleteButton action={deleteInquiryAction} id={q.id} name={`la consulta de ${q.name}`} back="/admin/consultas" detail="Se borra la consulta. Si ya la pasó a cliente, el cliente se conserva." />} />
      <InquiryForm inquiry={q} />
    </>
  );
}
