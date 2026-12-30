import Link from "next/link";
import { Plus, TriangleAlert } from "lucide-react";
import { addMoveAction, deleteTankAction, saveLotAction, saveTankAction } from "@/app/admin/ranch-actions";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { LotFields, MoveFields, TankFields } from "@/components/admin/ranch-forms";
import { Empty, PageHeader, Stat } from "@/components/admin/ui";
import { daysBetween } from "@/lib/bi/dates";
import { formatDate, formatNumber, todayBogota } from "@/lib/format";
import { lotKinds, place } from "@/lib/lab";
import { bank, bankOptions } from "@/server/bank";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Banco genético" };

export default async function Banco() {
  const user = await requireUser();
  const [{ tanks, lots, mismatches }, options] = await Promise.all([bank(), bankOptions()]);
  const today = todayBogota();
  const canEdit = hasRole(user, "vendedor");
  const isAdmin = hasRole(user, "admin");
  const sum = (k: "pajilla" | "embrion") => lots.filter((l) => l.lot.kind === k).reduce((n, l) => n + l.lot.units, 0);
  const others = lots.filter((l) => l.lot.clientId).reduce((n, l) => n + l.lot.units, 0);
  const newTank = (className: string) => canEdit && <FormDialog action={saveTankAction} title="Nuevo termo" submit="Guardar termo" trigger={{ className, content: <><Plus className="h-4 w-4" /> Termo</> }}><TankFields /></FormDialog>;
  return (
    <>
      <PageHeader
        title="Banco genético" subtitle="Qué hay en cada termo, dónde está y de quién es."
        action={tanks.length > 0 && canEdit && <div className="flex gap-2">{newTank("btn btn-ghost btn-sm")}<FormDialog action={saveLotAction} title="Guardar pajillas o embriones" submit="Guardar" trigger={{ className: "btn btn-gold btn-sm", content: <><Plus className="h-4 w-4" /> Pajillas o embriones</> }}><LotFields options={options} /></FormDialog></div>}
      />
      {!tanks.length ? (
        <Empty title="Registre su primer termo" text="Después guarda en él las pajillas y los embriones, con su canastilla y bastón. La recarga de nitrógeno le aparece en la Agenda." action={newTank("btn btn-gold")} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Pajillas" value={formatNumber(sum("pajilla"))} />
            <Stat label="Embriones" value={formatNumber(sum("embrion"))} />
            <div className="col-span-2 md:col-span-1"><Stat label="Guardado para clientes" value={formatNumber(others)} hint="Unidades que no son nuestras" /></div>
          </div>
          {mismatches.length > 0 && (
            <section className="mb-5 rounded-2xl border border-warn/30 bg-warn/[0.07] p-4 md:p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-warn"><TriangleAlert className="h-4 w-4" /> La página y el termo no coinciden</h2>
              <ul className="mt-2 space-y-1 text-sm">{mismatches.map((m) => <li key={m.id}>{canEdit ? <Link href={`/admin/bovinos/${m.id}`} className="underline decoration-white/30 underline-offset-4 hover:text-gold">{m.name}</Link> : m.name}: la página dice {m.page} y en los termos hay {m.tank}.</li>)}</ul>
            </section>
          )}
          <div className="space-y-4">
            {tanks.map((k) => {
              const inside = lots.filter((l) => l.lot.tankId === k.id);
              const days = k.nextFill ? daysBetween(today, k.nextFill) : null;
              return (
                <section key={k.id} className="card p-5 md:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-2xl break-words">{k.name}</h2>
                      <p className="mt-1 text-xs text-mist">{k.location && `${k.location} · `}{k.nextFill ? <span className={days! < 0 ? "text-bad" : days! <= 7 ? "text-warn" : undefined}>{days! < 0 ? "Recarga atrasada desde el" : "Recargar nitrógeno el"} {formatDate(k.nextFill)}</span> : "Sin fecha de recarga"}</p>
                      {k.notes && <p className="mt-1 text-xs break-words text-mist">{k.notes}</p>}
                    </div>
                    {canEdit && <div className="flex shrink-0"><FormDialog compact action={saveTankAction} id={k.id} title="Editar termo" name={k.name}><TankFields tank={k} /></FormDialog>{isAdmin && <DeleteButton compact action={deleteTankAction} id={k.id} name={k.name} detail="Solo se puede borrar vacío." />}</div>}
                  </div>
                  {!inside.length ? <p className="mt-4 text-sm text-mist">Vacío.</p> : (
                    <ul className="mt-3 divide-y divide-line border-t border-line">
                      {inside.map(({ lot, owner }) => (
                        <li key={lot.id} className="flex items-center gap-3">
                          <Link href={`/admin/banco/${lot.id}`} className="flex min-h-16 min-w-0 flex-1 items-center gap-4 py-2.5 hover:text-gold">
                            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm font-medium break-words">{lot.label}</span><span className="mt-0.5 block text-xs text-mist">{[lotKinds[lot.kind], place(lot), owner && `De ${owner}`].filter(Boolean).join(" · ")}</span></span>
                            <span className={lot.units ? "text-lg font-semibold tabular-nums" : "text-sm text-mist"}>{lot.units || "Agotado"}</span>
                          </Link>
                          {canEdit && <FormDialog action={addMoveAction} title={lot.label} submit="Guardar" trigger={{ className: "btn btn-ghost btn-sm shrink-0 !min-h-11 md:!min-h-9", content: "Mover" }}><MoveFields lot={lot} today={today} /></FormDialog>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
