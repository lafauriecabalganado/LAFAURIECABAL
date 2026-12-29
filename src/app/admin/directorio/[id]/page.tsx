import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MessageCircle, Pencil, Phone, ShieldAlert, UserPlus, Users } from "lucide-react";
import { convertRancherAction, deleteRancherAction } from "@/app/admin/actions";
import { DeleteButton } from "@/components/admin/crud";
import { Submit } from "@/components/admin/submit";
import { Badge, PageHeader, Section } from "@/components/admin/ui";
import { intlPhone, rancherStatus } from "@/lib/ranchers";
import { getRancher } from "@/server/ranchers";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Ganadero" };

export default async function RancherDetail({ params }: PageProps<"/admin/directorio/[id]">) {
  const user = await requireUser("vendedor");
  const { id } = await params;
  const r = /^[0-9a-f-]{36}$/.test(id) ? await getRancher(id) : null;
  if (!r) notFound();
  const wa = intlPhone(r.phone);
  const contact = r.status !== "no_contactar";
  const quick = "card flex flex-col items-center gap-1 py-3 text-xs transition-colors hover:border-gold/25";

  return (
    <>
      <PageHeader
        title={r.fullName}
        subtitle={[r.municipality, r.department].join(" · ")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {r.clientId ? (
              <Link href={`/admin/clientes/${r.clientId}`} className="btn btn-gold btn-sm"><Users className="h-4 w-4" /> Ver cliente</Link>
            ) : contact && (
              <form action={convertRancherAction}><input type="hidden" name="id" value={r.id} /><Submit className="btn-gold btn-sm"><UserPlus className="h-4 w-4" /> Pasar a clientes</Submit></form>
            )}
            <Link href={`/admin/directorio/${r.id}/editar`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link>
            {hasRole(user, "admin") && <DeleteButton action={deleteRancherAction} id={r.id} name={r.fullName} back="/admin/directorio" detail="Se borra del directorio y no se puede deshacer. Si ya es cliente, el cliente se conserva." />}
          </div>
        }
      />
      {contact && (wa || r.email) && (
        <div className="mb-4 grid grid-cols-3 gap-2 md:max-w-md">
          {wa && <a href={`tel:+${wa}`} className={quick}><Phone className="h-5 w-5 text-gold" /> Llamar</a>}
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={quick}><MessageCircle className="h-5 w-5 text-gold" /> WhatsApp</a>}
          {r.email && <a href={`mailto:${r.email}`} className={quick}><Mail className="h-5 w-5 text-gold" /> Correo</a>}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Ficha">
          <dl className="space-y-3 text-sm">
            {[
              ["Estado", <Badge key="s" value={r.clientId ? "convertida" : r.status} label={r.clientId ? "Ya es cliente" : rancherStatus[r.status]} />],
              ["Documento", r.docNumber ?? "—"],
              ["Celular", r.phone ?? "—"],
              ["Correo", r.email ?? "—"],
              ["Origen", r.source ?? "Anotado a mano"],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between gap-4"><dt className="text-mist">{k}</dt><dd className="min-w-0 text-right break-words">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-warn/10 px-3 py-2 text-xs text-warn">
            <ShieldAlert className="h-4 w-4 shrink-0" /> {contact ? "Sin autorización de datos registrada. Pídala en el primer contacto." : "Pidió que no lo contacten."}
          </p>
          {r.notes && <p className="mt-4 rounded-xl bg-white/[0.03] p-3 text-sm whitespace-pre-line text-mist">{r.notes}</p>}
        </Section>
        <Section title={r.farms.length === 1 ? "Finca" : `Fincas (${r.farms.length})`}>
          <ul className="divide-y divide-line text-sm">
            {r.farms.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0"><span className="block truncate">{f.vereda ?? f.municipality}</span><span className="text-xs text-dim">{f.municipality} · {f.department}</span></span>
                <span className="tabular-nums">{f.animals.toLocaleString("es-CO")} animales</span>
              </li>
            ))}
          </ul>
          {r.farms.length > 1 && <p className="mt-3 flex justify-between border-t border-line pt-4 font-semibold"><span>Total</span><span className="text-gold tabular-nums">{r.animals.toLocaleString("es-CO")} animales</span></p>}
        </Section>
      </div>
    </>
  );
}
