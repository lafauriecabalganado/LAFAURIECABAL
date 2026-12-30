import { notFound } from "next/navigation";
import { JobForm } from "@/components/admin/ranch-forms";
import { PageHeader } from "@/components/admin/ui";
import { todayBogota } from "@/lib/format";
import { jobNumber } from "@/lib/lab";
import { getJob, jobOptions } from "@/server/lab";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar trabajo de laboratorio" };

export default async function EditarTrabajo({ params }: PageProps<"/admin/laboratorio/[id]/editar">) {
  await requireUser("vendedor");
  const [job, options] = await Promise.all([getJob((await params).id), jobOptions()]);
  if (!job) notFound();
  return (
    <>
      <PageHeader title="Editar trabajo" subtitle={jobNumber(job.number)} />
      <JobForm job={job} options={options} today={todayBogota()} />
    </>
  );
}
