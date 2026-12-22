import { notFound } from "next/navigation";
import { ClientForm } from "@/components/admin/client-form";
import { agentOptions } from "@/server/agents";
import { PageHeader } from "@/components/admin/ui";
import { getClient } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar cliente" };

export default async function EditClient({ params }: PageProps<"/admin/clientes/[id]/editar">) {
  await requireUser("vendedor");
  const { id } = await params;
  const c = /^[0-9a-f-]{36}$/.test(id) ? await getClient(id) : null;
  if (!c) notFound();
  return (
    <>
      <PageHeader title={`Editar · ${c.fullName}`} />
      <ClientForm client={c} agents={await agentOptions()} />
    </>
  );
}
