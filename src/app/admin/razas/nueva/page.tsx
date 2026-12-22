import { BreedForm } from "@/components/admin/breed-form";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nueva raza" };

export default async function NewBreed() {
  await requireUser("admin");
  return (<><PageHeader title="Nueva raza" /><BreedForm /></>);
}
