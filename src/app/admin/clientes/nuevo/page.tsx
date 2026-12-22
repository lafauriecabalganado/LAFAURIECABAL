import { ClientForm } from "@/components/admin/client-form";
import { agentOptions } from "@/server/agents";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nuevo cliente" };

export default async function NewClient() {
  await requireUser("vendedor");
  return (
    <>
      <PageHeader title="Nuevo cliente" />
      <ClientForm agents={await agentOptions()} />
    </>
  );
}
