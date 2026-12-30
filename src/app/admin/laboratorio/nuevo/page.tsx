import { JobForm } from "@/components/admin/ranch-forms";
import { PageHeader } from "@/components/admin/ui";
import { todayBogota } from "@/lib/format";
import { jobOptions } from "@/server/lab";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nuevo trabajo de laboratorio" };

export default async function NuevoTrabajo() {
  await requireUser("vendedor");
  return (
    <>
      <PageHeader title="Nuevo trabajo de laboratorio" subtitle="Si lo programa con fecha, le aparece en la Agenda." />
      <JobForm options={await jobOptions()} today={todayBogota()} />
    </>
  );
}
