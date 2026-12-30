import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { addMoveAction, deleteLotAction, saveLotAction } from "@/app/admin/ranch-actions";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { LotFields, MoveFields } from "@/components/admin/ranch-forms";
import { PageHeader } from "@/components/admin/ui";
import { formatDate, todayBogota } from "@/lib/format";
import { lotKinds, moveReasons, place } from "@/lib/lab";
import { bankOptions, getLot } from "@/server/bank";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Material del banco" };

export default async function Material({ params }: PageProps<"/admin/banco/[id]">) {
  const user = await requireUser();
  const [r, options] = await Promise.all([getLot((await params).id), bankOptions()]);
  if (!r) notFound();
  const { lot, tank, owner, product, moves } = r;
  const canEdit = hasRole(user, "vendedor");
  return (
    <>
      <PageHeader
        title={lot.label} subtitle={[lotKinds[lot.kind], tank, place(lot)].filter(Boolean).join(" · ")}
        action={canEdit && (
          <div className="flex flex-wrap gap-2">
            <FormDialog action={addMoveAction} title="Mover" submit="Guardar" trigger={{ className: "btn btn-gold btn-sm", content: <><ArrowLeftRight className="h-4 w-4" /> Mover</> }}><MoveFields lot={lot} today={todayBogota()} /></FormDialog>
            <FormDialog action={saveLotAction} id={lot.id} title="Editar material" name={lot.label}><LotFields lot={lot} options={options} /></FormDialog>
            {hasRole(user, "admin") && <DeleteButton action={deleteLotAction} id={lot.id} name={lot.label} back="/admin/banco" detail="Se borra con todos sus movimientos. Si solo se acabó, anote la salida y conserve el historial." />}
          </div>
        )}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_2fr]">
        <section className="card p-5 md:p-6">
          <p className="text-xs text-mist">En el termo</p>
          <p className="font-display mt-1 text-5xl tabular-nums">{lot.units}</p>
          <dl className="mt-5 space-y-3.5 text-sm">
            <div><dt className="text-xs text-mist">De quién es</dt><dd className="mt-0.5">{lot.clientId && owner ? <Link href={`/admin/clientes/${lot.clientId}`} className="hover:text-gold">{owner}</Link> : "Nuestro"}</dd></div>
            {product?.id && <div><dt className="text-xs text-mist">En la página</dt><dd className="mt-0.5">{canEdit ? <Link href={`/admin/bovinos/${product.id}`} className="hover:text-gold">{product.name}</Link> : product.name} · {product.units ?? 0} disponibles</dd></div>}
            {lot.jobId && <div><dt className="text-xs text-mist">De dónde salió</dt><dd className="mt-0.5"><Link href={`/admin/laboratorio/${lot.jobId}`} className="hover:text-gold">Ver trabajo de laboratorio</Link></dd></div>}
            {lot.notes && <div><dt className="text-xs text-mist">Nota</dt><dd className="mt-0.5 break-words">{lot.notes}</dd></div>}
          </dl>
        </section>
        <section className="card p-5 md:p-6">
          <h2 className="font-semibold">Movimientos</h2>
          <ul className="mt-2 divide-y divide-line">
            {moves.map(({ move: m, by }) => (
              <li key={m.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0"><p className="text-sm">{m.reason === "ajuste" ? "Corrección por conteo" : moveReasons[m.reason].label}</p><p className="mt-0.5 text-xs break-words text-mist">{[formatDate(m.date), by, m.note].filter(Boolean).join(" · ")}</p></div>
                <span className={m.delta > 0 ? "font-semibold text-ok tabular-nums" : "font-semibold tabular-nums"}>{m.delta > 0 ? "+" : "−"}{Math.abs(m.delta)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
