import Link from "next/link";
import { notFound } from "next/navigation";
import { Inbox, Mail, MessageCircle, MousePointerClick, Pencil, Phone, Receipt, ShieldOff, Users, Wallet } from "lucide-react";
import { deleteAgentAction, revokePortalAction } from "@/app/admin/actions";
import { DeleteButton } from "@/components/admin/crud";
import { ClickChart } from "@/components/agents/click-chart";
import { CommissionList } from "@/components/agents/commission-list";
import { LinkShare } from "@/components/agents/link-share";
import { PortalCard } from "@/components/agents/portal-card";
import { Badge, PageHeader, Section, Stat } from "@/components/admin/ui";
import { brand, siteUrl } from "@/lib/brand";
import { formatCop, formatDate, formatDateTime, labels } from "@/lib/format";
import { formatPct } from "@/lib/referral";
import { getAgent } from "@/server/agents";
import { listAnimals } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Comisionista" };

export default async function AgentDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("vendedor");
  const { id } = await params;
  const [a, animals] = await Promise.all([
    /^[0-9a-f-]{36}$/.test(id) ? getAgent(id) : null,
    listAnimals({ publishedOnly: true, limit: 500 }),
  ]);
  if (!a) notFound();
  const isAdmin = hasRole(user, "admin");
  const m = a.metrics;
  const conversion = m.clicks ? Math.round((m.inquiries / m.clicks) * 100) : 0;
  const wa = a.phone?.replace(/\D/g, "");

  return (
    <>
      <PageHeader
        title={a.fullName}
        subtitle={[a.city, `Comisión ${formatPct(a.commissionBps)}`, a.active ? "Activo" : "Inactivo"].filter(Boolean).join(" · ")}
        action={isAdmin && (
          <div className="flex items-center gap-2">
            <Link href={`/admin/comisionistas/${a.id}/editar`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link>
            <DeleteButton action={deleteAgentAction} id={a.id} name={a.fullName} back="/admin/comisionistas" detail="Su link deja de funcionar. Las ventas y los clientes que trajo se conservan, sin su nombre. No se puede deshacer." />
          </div>
        )}
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {wa && <a href={`https://wa.me/${wa.startsWith("57") ? wa : `57${wa}`}`} target="_blank" rel="noopener noreferrer" className="chip !px-4 !py-2"><MessageCircle className="h-4 w-4 text-gold" /> WhatsApp</a>}
        {a.phone && <a href={`tel:${a.phone}`} className="chip !px-4 !py-2"><Phone className="h-4 w-4 text-gold" /> Llamar</a>}
        {a.email && <a href={`mailto:${a.email}`} className="chip !px-4 !py-2"><Mail className="h-4 w-4 text-gold" /> Correo</a>}
        {a.payoutInfo && <span className="chip !px-4 !py-2"><Wallet className="h-4 w-4 text-gold" /> {a.payoutInfo}</span>}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visitas por su link" value={m.clicks} hint={`${m.clicks30} en los últimos 30 días`} icon={MousePointerClick} />
        <Stat label="Consultas" value={m.inquiries} hint={`${conversion} % de las visitas`} icon={Inbox} />
        <Stat label="Ventas cerradas" value={m.sales} hint={formatCop(m.salesValue)} icon={Receipt} />
        <Stat label="Por pagar" value={formatCop(m.commissions.por_pagar)} hint={`Pagado: ${formatCop(m.commissions.pagada)}`} icon={Wallet} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Section title="Su link para compartir">
            {a.active ? (
              <LinkShare base={siteUrl} code={a.code} brandName={brand.name} animals={animals.items.map((x) => ({ slug: x.slug, name: x.name, breed: x.breed.name }))} />
            ) : (
              <p className="text-sm text-mist">El comisionista está inactivo: su link lleva al sitio pero no registra visitas ni comisiones.</p>
            )}
          </Section>
          <Section title="Comisiones">
            <CommissionList items={a.commissions} canPay={isAdmin} />
          </Section>
        </div>

        <div className="space-y-5">
          <Section title="Visitas · 30 días">
            <ClickChart data={a.daily} />
          </Section>
          {isAdmin && (
            <Section title="Panel privado del comisionista">
              <PortalCard agentId={a.id} agentName={a.fullName} hasPortal={a.hasPortal} since={a.portalTokenAt ? formatDate(a.portalTokenAt) : undefined} />
              {a.hasPortal && (
                <form action={revokePortalAction} className="mt-3">
                  <input type="hidden" name="id" value={a.id} />
                  <button className="inline-flex items-center gap-1.5 text-xs text-dim hover:text-bad"><ShieldOff className="h-3.5 w-3.5" /> Desactivar panel</button>
                </form>
              )}
            </Section>
          )}
          <Section title={`Clientes que trajo (${a.clients.length})`}>
            {a.clients.length ? (
              <ul className="space-y-2">
                {a.clients.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/admin/clientes/${c.id}`} className="truncate hover:text-gold"><Users className="mr-1.5 inline h-3.5 w-3.5 text-dim" />{c.fullName}{c.city ? <span className="text-dim"> · {c.city}</span> : null}</Link>
                    <Badge value={c.status} label={labels.clientStatus[c.status]} />
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-dim">Todavía ninguno.</p>}
          </Section>
          <Section title="Consultas por su link">
            {a.inquiries.length ? (
              <ul className="space-y-3">
                {a.inquiries.map((q) => (
                  <li key={q.id} className="text-sm">
                    <p className="font-medium">{q.name} {q.animal && <span className="text-xs text-gold">· {q.animal.name}</span>}</p>
                    <p className="line-clamp-2 text-xs text-mist">{q.message}</p>
                    <p className="text-[0.65rem] text-dim">{formatDateTime(q.createdAt)} · {labels.inquiryStatus[q.status]}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-dim">Sin consultas todavía.</p>}
          </Section>
        </div>
      </div>
    </>
  );
}
