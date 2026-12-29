import { RancherForm } from "@/components/admin/rancher-form";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nuevo ganadero" };

export default async function NewRancher() {
  await requireUser("vendedor");
  return (<><PageHeader title="Nuevo ganadero" /><RancherForm /></>);
}
