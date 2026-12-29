import { InquiryForm } from "@/components/admin/inquiry-form";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nueva consulta" };

export default async function NewInquiry() {
  await requireUser("vendedor");
  return (<><PageHeader title="Nueva consulta" subtitle="Para quien llamó, escribió o visitó la finca." /><InquiryForm /></>);
}
