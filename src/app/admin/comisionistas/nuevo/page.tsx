import { AgentForm } from "@/components/admin/agent-form";
import { PageHeader } from "@/components/admin/ui";
import { siteUrl } from "@/lib/brand";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nuevo comisionista" };

export default async function NewAgent() {
  await requireUser("admin");
  return (
    <>
      <PageHeader title="Nuevo comisionista" subtitle="Al guardarlo se crea su link personal para compartir." />
      <AgentForm base={siteUrl} />
    </>
  );
}
