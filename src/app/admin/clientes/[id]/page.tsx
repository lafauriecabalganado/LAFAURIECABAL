import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { Mail, MessageCircle, Pencil, Phone, Plus, Send, ShieldAlert, ShieldCheck } from "lucide-react";
import { deleteClientAction } from "@/app/admin/actions";
import { TaskList, Timeline } from "@/components/admin/activity";
import { DeleteButton } from "@/components/admin/crud";
import { InteractionForm } from "@/components/admin/interaction-form";
import { QuoteButton } from "@/components/admin/quote-dialog";
import { StagePath } from "@/components/admin/stage-change";
import { Badge, PageHeader, Section } from "@/components/admin/ui";
import { formatCop, formatDate, labels, todayBogota } from "@/lib/format";
import { intlPhone } from "@/lib/ranchers";
import { clientLinks, getClient } from "@/server/services";
import { itemsLabel, saleNumber } from "@/lib/sale-docs";
import { quoteOptions } from "@/server/quotes";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Cliente" };

type Item = NonNullable<Awaited<ReturnType<typeof getClient>>>["interactions"][number];
const filters: [key: string, label: string, match: (i: Item) => boolean][] = [
  ["todo", "Todo", () => true],
  ["etapas", "Cambios de etapa", (i) => i.toStage !== null],
  ["notas", "Notas", (i) => i.type === "nota"],
  ["llamadas", "Llamadas", (i) => i.type === "llamada"],
  ["mensajes", "Mensajes", (i) => i.type === "whatsapp" || i.type === "email"],
  ["encuentros", "Visitas y reuniones", (i) => i.type === "visita" || i.type === "reunion"],
  ["tareas", "Tareas", (i) => i.nextFollowUp !== null],
];

export default async function ClientDetail({ params, searchParams }: PageProps<"/admin/clientes/[id]">) {
  const user = await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [c, links] = /^[0-9a-f-]{36}$/.test(id) ? await Promise.all([getClient(id), clientLinks(id)]) : [null, null];
  if (!c || !links) notFound();
  const seller = hasRole(user, "vendedor");
  const options = seller ? await quoteOptions() : null;
  const quotes = c.sales.filter((s) => s.status === "cotizada");
  const bought = c.sales.filter((s) => s.status !== "cotizada");
  const paid = c.sales.filter((s) => s.status === "pagada" || s.status === "entregada");
  const total = paid.reduce((a, s) => a + s.subtotalCop, 0);
  const wa = intlPhone(c.phone);
  const tasks = c.interactions.filter((i) => i.nextFollowUp && !i.followUpDoneAt).sort((a, b) => (a.nextFollowUp! < b.nextFollowUp! ? -1 : 1));
  const shown = filters.find(([k]) => k === sp.ver) ?? filters[0];
  const contact = [
    { href: c.phone && `tel:${c.phone}`, label: "Llamar", icon: Phone },
    { href: wa && `https://wa.me/${wa}`, label: "WhatsApp", icon: MessageCircle },
    { href: c.email && `mailto:${c.email}`, label: "Correo", icon: Mail },
  ].filter((x) => x.href);

  return (
    <>
      <PageHeader
        title={c.fullName}
        subtitle={[c.farmName, c.city, c.department].filter(Boolean).join(" · ")}
        action={
          seller && (
            <div className="flex flex-wrap items-center gap-2">
              {options && <QuoteButton client={{ id: c.id, name: c.fullName }} stage={c.status} options={options} />}
              <Link href={`/admin/ventas/nueva?cliente=${c.id}`} className="btn btn-ghost btn-sm"><Plus className="h-4 w-4" /> Venta</Link>
              <Link href={`/admin/clientes/${c.id}/editar`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link>
              {hasRole(user, "admin") && <DeleteButton action={deleteClientAction} id={c.id} name={c.fullName} back="/admin/clientes" detail="Se borran sus datos de Clientes y todo su seguimiento. Si vino del Directorio, allí se conserva. Si tiene ventas no se puede borrar: páselo a Inactivo." />}
            </div>
          )
        }
      />
      <StagePath client={{ id: c.id, name: c.fullName }} stage={c.status} canMove={seller} options={options} />

      {/* Datos · Actividad · Enlazado. En celular la actividad va primero. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[270px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[250px_minmax(0,1fr)_260px] xl:grid-rows-none">
        <div className="order-2 space-y-4 lg:order-none">
          <Section title="Datos" className="md:!p-5">
            {contact.length > 0 && (
              <div className="mb-5 flex gap-2">
                {contact.map((x) => (
                  <a key={x.label} href={x.href!} target={x.label === "WhatsApp" ? "_blank" : undefined} rel="noopener noreferrer" className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-line text-[11px] text-mist transition-colors hover:border-gold/40 hover:text-gold"><x.icon className="h-4 w-4 text-gold" strokeWidth={1.7} /> {x.label}</a>
                ))}
              </div>
            )}
            <dl className="space-y-3 text-sm">
              {[
                ["Teléfono", c.phone ?? "—"],
                ["Correo", c.email ?? "—"],
                ["Documento", c.docNumber ? `${c.docType ?? ""} ${c.docNumber}` : "—"],
                ["Tipo", c.type === "empresa" ? "Empresa" : "Persona natural"],
                ["Finca", c.farmName ?? "—"],
                ["Origen", labels.clientSource[c.source]],
              ].map(([k, v]) => (
                <div key={k}><dt className="text-xs text-mist">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>
              ))}
            </dl>
            {c.interests.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{c.interests.map((i) => <span key={i} className="chip">{i}</span>)}</div>}
            <p className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${c.dataConsent ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>
              {c.dataConsent ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
              {c.dataConsent ? `Autorización de datos: ${formatDate(c.dataConsentAt)}` : "Sin autorización de tratamiento de datos"}
            </p>
            {c.notes && <p className="mt-4 rounded-xl bg-white/[0.03] p-3 text-sm break-words whitespace-pre-line text-mist">{c.notes}</p>}
          </Section>
        </div>

        <div className="order-1 min-w-0 space-y-4 lg:order-none lg:row-span-2 xl:row-span-1">
          {tasks.length > 0 && <Section title={`Pendiente (${tasks.length})`}><TaskList tasks={tasks} today={todayBogota()} canEdit={seller} /></Section>}
          {seller && <Section title="Anotar actividad"><InteractionForm clientId={c.id} /></Section>}
          <Section title="Historial">
            {c.interactions.length > 0 && (
              <nav aria-label="Filtrar historial" className="no-scrollbar -mx-5 mb-6 flex gap-1.5 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
                {filters.filter(([k, , match]) => k === shown[0] || c.interactions.some(match)).map(([k, label]) => (
                  <Link key={k} href={k === "todo" ? `/admin/clientes/${c.id}` : `/admin/clientes/${c.id}?ver=${k}`} scroll={false} aria-current={k === shown[0] ? "true" : undefined} className={clsx("flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-xs transition-colors md:min-h-8", k === shown[0] ? "bg-white/10 text-ivory" : "text-mist hover:text-ivory")}>{label}</Link>
                ))}
              </nav>
            )}
            <Timeline items={c.interactions.filter(shown[2])} canEdit={seller} canDelete={hasRole(user, "admin")} created={shown[0] === "todo" ? { at: c.createdAt, source: labels.clientSource[c.source] } : undefined} />
          </Section>
        </div>

        <div className="order-3 space-y-4 lg:order-none">
          {quotes.length > 0 && (
            <Section title={`Cotizaciones (${quotes.length})`} className="md:!p-5">
              <SaleRows list={quotes} />
              {seller && <Link href={`/admin/clientes/${c.id}/cotizaciones`} className="btn btn-ghost btn-sm mt-3 w-full"><Send className="h-4 w-4" /> Enviar o imprimir</Link>}
            </Section>
          )}
          <Section title={`Compras (${bought.length})`} className="md:!p-5">
            {bought.length ? (
              <>
                <p className="font-display text-2xl text-gold tabular-nums">{formatCop(total)}</p>
                <p className="mb-2 text-xs text-mist">Compras cerradas, sin IVA ni flete</p>
                <SaleRows list={bought} />
              </>
            ) : (
              <p className="text-sm text-mist">Aún no ha comprado.</p>
            )}
          </Section>
          {(c.agent || links.inquiries.length > 0 || (seller && links.ranchers.length > 0)) && (
            <Section title="Enlazado" className="md:!p-5">
              <ul className="space-y-4 text-sm">
                {c.agent && <li><span className="block text-xs text-mist">Comisionista</span>{seller ? <Link href={`/admin/comisionistas/${c.agent.id}`} className="text-gold hover:underline">{c.agent.fullName}</Link> : c.agent.fullName}</li>}
                {seller && links.ranchers.map((x) => <li key={x.id}><span className="block text-xs text-mist">Directorio ganadero</span><Link href={`/admin/directorio/${x.id}`} className="text-gold hover:underline">{x.animals.toLocaleString("es-CO")} animales · {x.municipality}</Link></li>)}
                {links.inquiries.map((x) => <li key={x.id}><span className="block text-xs text-mist">Consulta web · {formatDate(x.createdAt)}</span><span className="line-clamp-3 break-words">{x.message}</span></li>)}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

type SaleRow = NonNullable<Awaited<ReturnType<typeof getClient>>>["sales"][number];
function SaleRows({ list }: { list: SaleRow[] }) {
  const today = todayBogota();
  return (
    <ul className="divide-y divide-line">
      {list.map((s) => (
        <li key={s.id} className="py-3 text-sm first:pt-0">
          <Link href={`/admin/ventas/${s.id}`} className="block truncate hover:text-gold">{itemsLabel(s.items)}</Link>
          <span className="mt-1 flex items-center justify-between gap-2"><span className="font-semibold tabular-nums">{formatCop(s.totalCop)}</span>{s.status !== "cotizada" ? <Badge value={s.status} label={labels.saleStatus[s.status]} /> : s.validUntil && <span className={s.validUntil < today ? "text-xs text-warn" : "text-xs text-mist"}>{s.validUntil < today ? "Venció" : "Vale hasta"} {formatDate(s.validUntil)}</span>}</span>
          <span className="text-xs text-dim">{saleNumber(s.number)} · {formatDate(s.saleDate)}</span>
        </li>
      ))}
    </ul>
  );
}
