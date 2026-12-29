import { notFound } from "next/navigation";
import { RancherForm } from "@/components/admin/rancher-form";
import { PageHeader } from "@/components/admin/ui";
import { getRancher } from "@/server/ranchers";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar ganadero" };

export default async function EditRancher({ params }: PageProps<"/admin/directorio/[id]/editar">) {
  await requireUser("vendedor");
  const { id } = await params;
  const r = /^[0-9a-f-]{36}$/.test(id) ? await getRancher(id) : null;
  if (!r) notFound();
  return (<><PageHeader title={r.fullName} subtitle="Directorio ganadero" /><RancherForm rancher={r} /></>);
}
