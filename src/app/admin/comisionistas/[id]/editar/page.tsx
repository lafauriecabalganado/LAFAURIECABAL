import { notFound } from "next/navigation";
import { AgentForm } from "@/components/admin/agent-form";
import { PageHeader } from "@/components/admin/ui";
import { siteUrl } from "@/lib/brand";
import { getAgent } from "@/server/agents";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar comisionista" };

export default async function EditAgent({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("admin");
  const { id } = await params;
  const a = /^[0-9a-f-]{36}$/.test(id) ? await getAgent(id) : null;
  if (!a) notFound();
  return (
    <>
      <PageHeader title={`Editar · ${a.fullName}`} subtitle="Si cambia el código, el link anterior deja de funcionar." />
      <AgentForm agent={a} base={siteUrl} />
    </>
  );
}
