import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, MessageCircle, Pencil, Phone, Receipt, ShieldCheck, ShieldAlert } from "lucide-react";
import { Badge, PageHeader, Section } from "@/components/admin/ui";
import { InteractionFields, InteractionForm } from "@/components/admin/interaction-form";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { deleteClientAction, deleteInteractionAction, updateInteractionAction } from "@/app/admin/actions";
import { formatCop, formatDate, formatDateTime, labels } from "@/lib/format";
import { getClient } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Cliente" };

export default async function ClientDetail({ params }: PageProps<"/admin/clientes/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const c = /^[0-9a-f-]{36}$/.test(id) ? await getClient(id) : null;
  if (!c) notFound();
  const paid = c.sales.filter((s) => s.status === "pagada" || s.status === "entregada");
  const total = paid.reduce((a, s) => a + s.priceCop * s.quantity, 0);
  const wa = c.phone?.replace(/\D/g, "");

  return (
    <>
      <PageHeader
        title={c.fullName}
        subtitle={[c.farmName, c.city, c.department].filter(Boolean).join(" · ")}
        action={
          hasRole(user, "vendedor") && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/admin/ventas/nueva?cliente=${c.id}`} className="btn btn-gold btn-sm"><Receipt className="h-4 w-4" /> Venta</Link>
              <Link href={`/admin/clientes/${c.id}/editar`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link>
              {hasRole(user, "admin") && <DeleteButton action={deleteClientAction} id={c.id} name={c.fullName} back="/admin/clientes" detail="Se borran sus datos de Clientes y todo su seguimiento. Si vino del Directorio, allí se conserva. Si tiene ventas no se puede borrar: páselo a Inactivo." />}
            </div>
          )
        }
      />

      {/* Acciones rápidas tipo app */}
      <div className="mb-4 grid grid-cols-3 gap-2 md:hidden">
        {c.phone && <a href={`tel:${c.phone}`} className="card flex flex-col items-center gap-1 py-3 text-xs"><Phone className="h-5 w-5 text-gold" /> Llamar</a>}
        {wa && <a href={`https://wa.me/${wa.length === 10 ? `57${wa}` : wa}`} target="_blank" rel="noopener noreferrer" className="card flex flex-col items-center gap-1 py-3 text-xs"><MessageCircle className="h-5 w-5 text-gold" /> WhatsApp</a>}
        {c.email && <a href={`mailto:${c.email}`} className="card flex flex-col items-center gap-1 py-3 text-xs"><Mail className="h-5 w-5 text-gold" /> Correo</a>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <Section title="Ficha">
            <dl className="space-y-3 text-sm">
              {[
                ["Estado", <Badge key="s" value={c.status} label={labels.clientStatus[c.status]} />],
                ["Tipo", c.type === "empresa" ? "Empresa" : "Persona natural"],
                ["Documento", c.docNumber ? `${c.docType ?? ""} ${c.docNumber}` : "—"],
                ["Correo", c.email ?? "—"],
                ["Teléfono", c.phone ?? "—"],
                ["Origen", labels.clientSource[c.source]],
                ["Comisionista", c.agent ? <Link key="ag" href={`/admin/comisionistas/${c.agent.id}`} className="text-gold hover:underline">{c.agent.fullName}</Link> : "—"],
                ["Cliente desde", formatDate(c.createdAt)],
                ["Total comprado", <span key="t" className="font-semibold text-gold">{formatCop(total)}</span>],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-4">
                  <dt className="text-mist">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
            {c.interests.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">{c.interests.map((i) => <span key={i} className="chip">{i}</span>)}</div>
            )}
            <p className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${c.dataConsent ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>
              {c.dataConsent ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
              {c.dataConsent ? `Autorización de datos: ${formatDate(c.dataConsentAt)}` : "Sin autorización de tratamiento de datos"}
            </p>
            {c.notes && <p className="mt-4 rounded-xl bg-white/[0.03] p-3 text-sm whitespace-pre-line text-mist">{c.notes}</p>}
          </Section>

          <Section title={`Compras (${c.sales.length})`}>
            {c.sales.length ? (
              <ul className="divide-y divide-line">
                {c.sales.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span className="min-w-0">
                      {hasRole(user, "vendedor") ? <Link href={`/admin/ventas/${s.id}`} className="block truncate hover:text-gold">{s.animal.name}{s.quantity > 1 ? ` × ${s.quantity}` : ""}</Link> : <span className="block truncate">{s.animal.name}{s.quantity > 1 ? ` × ${s.quantity}` : ""}</span>}
                      <span className="text-xs text-dim">{formatDate(s.saleDate)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold tabular-nums">{formatCop(s.priceCop * s.quantity)}</span>
                      <Badge value={s.status} label={labels.saleStatus[s.status]} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-mist">Aún no ha comprado.</p>
            )}
          </Section>
        </div>

        <Section title="Seguimiento">
          {hasRole(user, "vendedor") && <InteractionForm clientId={c.id} />}
          <ol className="relative mt-6 space-y-5 border-l border-line pl-5">
            {c.interactions.map((i) => (
              <li key={i.id} className="relative">
                <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-gold" />
                <div className="flex flex-wrap items-center gap-2 text-xs text-mist">
                  <span className="chip">{labels.interaction[i.type]}</span>
                  {formatDateTime(i.createdAt)} · {i.user?.name ?? "Sistema"}
                </div>
                <p className="mt-1.5 text-sm whitespace-pre-line">{i.summary}</p>
                {i.nextFollowUp && <p className="mt-1 text-xs text-gold">Próximo seguimiento: {formatDate(i.nextFollowUp)}</p>}
                <div className="mt-1 -ml-2 flex">
                  {hasRole(user, "vendedor") && <FormDialog compact action={updateInteractionAction} id={i.id} title="Corregir seguimiento" name="seguimiento"><InteractionFields value={i} /></FormDialog>}
                  {hasRole(user, "admin") && <DeleteButton compact action={deleteInteractionAction} id={i.id} name="este seguimiento" />}
                </div>
              </li>
            ))}
            {!c.interactions.length && <li className="text-sm text-mist">Sin interacciones registradas.</li>}
          </ol>
        </Section>
      </div>

    </>
  );
}
