import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Snowflake } from "lucide-react";
import { deleteJobAction, deleteTransferAction, saveLotAction, saveTransferAction } from "@/app/admin/ranch-actions";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { LotFields, TransferFields } from "@/components/admin/ranch-forms";
import { Badge, PageHeader } from "@/components/admin/ui";
import { formatDate, todayBogota } from "@/lib/format";
import { jobKinds, jobNumber, jobStatuses, rate, transferResults } from "@/lib/lab";
import { bankOptions } from "@/server/bank";
import { getJob } from "@/server/lab";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Trabajo de laboratorio" };

export default async function Trabajo({ params }: PageProps<"/admin/laboratorio/[id]">) {
  const user = await requireUser();
  const [job, options] = await Promise.all([getJob((await params).id), bankOptions()]);
  if (!job) notFound();
  const today = todayBogota();
  const canEdit = hasRole(user, "vendedor");
  const cross = [job.donorName, job.sireName].filter(Boolean).join(" × ");
  const known = job.transfers.filter((x) => x.result !== "por_confirmar");
  const pregnant = job.transfers.filter((x) => x.result === "prenada").length;
  // De cada paso al siguiente, cuánto se conservó.
  const steps = job.kind === "pive"
    ? ([["Ovocitos", job.oocytes, null], ["Viables", job.viable, rate(job.viable, job.oocytes)], ["Embriones", job.embryos, rate(job.embryos, job.viable)], ["Congelados", job.frozen, null], ["Transferidos", job.transfers.length || null, null]] as const)
    : job.kind === "congelacion" ? ([["Congelados", job.frozen, null]] as const) : [];
  const left = job.embryos == null ? null : job.embryos - (job.frozen ?? 0) - job.transfers.length;
  const toStore = job.frozen ? job.frozen - job.lots.reduce((n, l) => n + l.units, 0) : 0;
  return (
    <>
      <PageHeader
        title={cross || jobKinds[job.kind]}
        subtitle={`${jobNumber(job.number)} · ${jobKinds[job.kind]}`}
        action={canEdit && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/laboratorio/${job.id}/editar`} className="btn btn-gold btn-sm"><Pencil className="h-4 w-4" /> {job.kind === "transferencia" ? "Editar" : "Anotar resultados"}</Link>
            {hasRole(user, "admin") && <DeleteButton action={deleteJobAction} id={job.id} name={jobNumber(job.number)} back="/admin/laboratorio" detail="Se borran también sus receptoras. Lo que ya guardó en el banco genético se conserva." />}
          </div>
        )}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_2fr]">
        <section className="card p-5 md:p-6">
          <Badge value={job.status} label={jobStatuses[job.status]} />
          <dl className="mt-4 space-y-3.5 text-sm">
            <Data label="Fecha">{formatDate(job.date)}</Data>
            {job.donorName && <Data label="Donadora">{job.donorId && canEdit ? <Link href={`/admin/bovinos/${job.donorId}#historia`} className="hover:text-gold">{job.donorName}</Link> : job.donorName}</Data>}
            {job.sireName && <Data label="Toro">{job.sireId && canEdit ? <Link href={`/admin/bovinos/${job.sireId}#historia`} className="hover:text-gold">{job.sireName}</Link> : job.sireName}</Data>}
            <Data label="Para quién">{job.client?.id ? <Link href={`/admin/clientes/${job.client.id}`} className="hover:text-gold">{job.client.name}</Link> : "Para nosotros"}</Data>
            {job.notes && <Data label="Nota"><span className="whitespace-pre-line">{job.notes}</span></Data>}
          </dl>
        </section>

        <div className="space-y-4">
          {steps.length > 0 && (
            <section className="card p-5 md:p-6">
              <h2 className="font-semibold">Resultados</h2>
              <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-5">
                {steps.map(([label, n, p]) => <div key={label}><dt className="text-xs text-mist">{label}</dt><dd className="font-display mt-1 text-3xl tabular-nums">{n ?? "—"}</dd>{p != null && <dd className="text-xs text-mist tabular-nums">{p} % del paso anterior</dd>}</div>)}
              </dl>
              {left != null && left > 0 && <p className="mt-5 text-sm text-warn">{left === 1 ? "Falta decir qué pasó con 1 embrión" : `Falta decir qué pasó con ${left} embriones`}: congelado o transferido.</p>}
              {left != null && left < 0 && <p className="mt-5 text-sm text-bad">Hay más congelados y transferidos ({job.embryos! - left}) que embriones producidos ({job.embryos}). Revise los números.</p>}
            </section>
          )}

          {(job.frozen ?? 0) > 0 && (
            <section className="card p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold">En el banco genético</h2>
                {canEdit && toStore > 0 && options.tanks.length > 0 && <FormDialog action={saveLotAction} title="Guardar en el termo" submit="Guardar" trigger={{ className: "btn btn-ghost btn-sm", content: <><Snowflake className="h-4 w-4" /> Guardar en un termo</> }}><LotFields options={options} start={{ kind: "embrion", label: cross, units: toStore, jobId: job.id, clientId: job.clientId }} /></FormDialog>}
              </div>
              {job.lots.length > 0 && <ul className="mt-3 divide-y divide-line">{job.lots.map((l) => <li key={l.id}><Link href={`/admin/banco/${l.id}`} className="flex min-h-11 items-center justify-between gap-4 text-sm hover:text-gold"><span className="min-w-0 truncate">{l.tank}</span><span className="tabular-nums">{l.units}</span></Link></li>)}</ul>}
              {!job.lots.length && <p className="mt-2 text-sm text-mist">{options.tanks.length ? "Aún no ha dicho en qué termo quedaron." : <>Primero registre un termo en <Link href="/admin/banco" className="text-gold underline">Banco genético</Link>.</>}</p>}
            </section>
          )}

          {(job.kind !== "congelacion" || job.transfers.length > 0) && (
            <section className="card p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="font-semibold">Receptoras</h2>{known.length > 0 && <p className="mt-0.5 text-xs text-mist">{pregnant} de {known.length} confirmadas quedaron preñadas ({rate(pregnant, known.length)} %)</p>}</div>
                {canEdit && <FormDialog action={saveTransferAction} title="Nueva receptora" submit="Guardar" trigger={{ className: "btn btn-ghost btn-sm", content: <><Plus className="h-4 w-4" /> Receptora</> }}><TransferFields jobId={job.id} today={today} /></FormDialog>}
              </div>
              {!job.transfers.length ? <p className="mt-3 text-sm text-mist">Anote cada receptora. El día de confirmar la preñez le aparece en la Agenda.</p> : (
                <ul className="mt-3 divide-y divide-line">
                  {job.transfers.map((x) => (
                    <li key={x.id} className="flex items-start gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium break-words">{x.recipient}</span><Badge value={x.result} label={transferResults[x.result]} /></p>
                        <p className="mt-1 text-xs text-mist">Transferida el {formatDate(x.date)}{x.result === "por_confirmar" && x.checkDate && ` · Confirmar el ${formatDate(x.checkDate)}`}{x.dueDate && ` · Parto probable ${formatDate(x.dueDate)}`}</p>
                        {x.notes && <p className="mt-1 text-xs break-words text-mist">{x.notes}</p>}
                      </div>
                      {canEdit && <div className="flex shrink-0"><FormDialog compact action={saveTransferAction} id={x.id} title="Editar receptora" name={x.recipient}><TransferFields jobId={job.id} transfer={x} today={today} /></FormDialog><DeleteButton compact action={deleteTransferAction} id={x.id} name={x.recipient} /></div>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
const Data = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt className="text-xs text-mist">{label}</dt><dd className="mt-0.5 break-words">{children}</dd></div>;
