import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { Check, CircleAlert, CircleCheck, ExternalLink, FileText, Minus, Pencil } from "lucide-react";
import { deleteDocumentAction, deletePaymentAction, deleteSaleAction } from "@/app/admin/actions";
import { DeleteButton } from "@/components/admin/crud";
import { DocButton, PaymentButton, SalePath, TransportButton } from "@/components/admin/sale-actions";
import { SaleTotals } from "@/components/admin/sale-totals";
import { PageHeader, Section } from "@/components/admin/ui";
import { formatCop, formatDate, labels } from "@/lib/format";
import { commissionLabels } from "@/lib/referral";
import { docGroups, docsFor, levelLabels, purposes, saleNumber } from "@/lib/sale-docs";
import { bpsText, computeSale, isLive, ivaKinds, taxDefaults } from "@/lib/tax";
import { getFiscal } from "@/server/fiscal";
import { getSale } from "@/server/sales";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Venta" };

export default async function SaleDetail({ params }: PageProps<"/admin/ventas/[id]">) {
  const user = await requireUser();
  const [s, { rules, seller }] = await Promise.all([getSale((await params).id), getFiscal()]);
  if (!s) notFound();
  const canEdit = hasRole(user, "vendedor");
  const admin = hasRole(user, "admin");
  const m = computeSale({ items: s.items.map((i) => ({ type: i.animal.productType, quantity: i.quantity, priceCop: i.priceCop, ivaKind: i.ivaKind, ivaBps: i.ivaBps })), discountCop: s.discountCop, freightCop: s.freightCop, date: s.saleDate, tax: { ...taxDefaults(rules), ...s.tax }, rules });
  // Manda lo que se guardó con la venta: si después cambian las reglas, la venta no cambia sola.
  const math = m.total === s.totalCop && m.withheld === s.withheldCop ? m : { ...m, iva: s.ivaCop, total: s.totalCop, withheld: s.withheldCop, net: s.receivable, rete: [], reteIva: 0, reteIca: 0 };
  const docs = docsFor(s.context);
  const have = new Map(s.documents.map((d) => [d.kind, d]));
  const live = s.items.some((i) => isLive(i.animal.productType));
  const t = s.transport;
  const papers = [["cotizacion", "Cotización"], ["compraventa", "Documento de compraventa"], ["entrega", "Acta de entrega"], ["cuenta", "Estado de cuenta"]];
  const open = s.status !== "cotizada" && s.status !== "cancelada";

  return (
    <>
      <PageHeader
        title={saleNumber(s.number)}
        subtitle={`${s.client.fullName} · ${formatDate(s.saleDate)}`}
        action={canEdit && (
          <div className="flex gap-2">
            <Link href={`/admin/ventas/${s.id}/editar`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link>
            {admin && <DeleteButton action={deleteSaleAction} id={s.id} name="esta venta" back="/admin/ventas" detail="Se borran también sus pagos y documentos, el inventario se devuelve y la comisión sin pagar se elimina. No se puede deshacer. Si el negocio se cayó, mejor cancélela: así queda en el historial." />}
          </div>
        )}
      />
      <SalePath id={s.id} status={s.status} balance={s.balance} paid={s.paid} missing={s.missing} method={s.paymentMethod} canMove={canEdit} />
      {s.expired && <Notice>La cotización venció el {formatDate(s.validUntil)}. Edítela para cambiar la fecha o el precio.</Notice>}
      {s.overdue && <Notice bad>El pago venció el {formatDate(s.dueDate)}. Faltan {formatCop(s.balance)}.</Notice>}
      {open && s.missing.length > 0 && <Notice>Para {s.status === "entregada" ? "completar" : "entregar"} faltan: {s.missing.join(", ")}.</Notice>}
      {open && !s.missing.length && <p className="mb-4 flex items-start gap-2.5 rounded-2xl bg-ok/10 px-4 py-3 text-sm text-ok"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0" /> Los requisitos obligatorios están registrados.</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <Section title={live ? "Animales y productos" : "Productos"}>
            <ul className="divide-y divide-line">
              {s.items.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link href={canEdit ? `/admin/bovinos/${i.animal.id}` : `/catalogo/${i.animal.slug}`} className="font-medium hover:text-gold">{i.animal.name}</Link>
                    <p className="text-xs leading-relaxed text-mist">{[labels.productType[i.animal.productType], i.animal.breed.name, i.animal.registration && `Reg. ${i.animal.registration}`, i.animal.traceId && `DIN ${i.animal.traceId}`].filter(Boolean).join(" · ")}</p>
                    <p className="text-xs text-dim">{i.ivaKind === "gravado" ? `IVA ${bpsText(i.ivaBps)}` : ivaKinds[i.ivaKind]}</p>
                  </div>
                  <div className="shrink-0 text-right"><p className="font-semibold tabular-nums">{formatCop(i.priceCop * i.quantity)}</p>{i.quantity > 1 && <p className="text-xs text-mist tabular-nums">{i.quantity} × {formatCop(i.priceCop)}</p>}</div>
                </li>
              ))}
            </ul>
          </Section>

          {(Object.keys(docGroups) as (keyof typeof docGroups)[]).map((g) => {
            const list = docs.filter((d) => d.group === g);
            if (!list.length) return null;
            return (
              <Section key={g} title={`Documentos: ${docGroups[g].toLowerCase()}`}>
                <ul className="divide-y divide-line">
                  {list.map((d) => {
                    const h = have.get(d.kind);
                    const late = !!h?.expiresOn && h.expiresOn < s.asOf;
                    const done = h && !late;
                    return (
                      <li key={d.kind} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
                        <span className={clsx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", late ? "bg-bad/15 text-bad" : done ? (h.status === "listo" ? "bg-ok/15 text-ok" : "bg-white/10 text-mist") : d.level === "obligatorio" ? "bg-warn/15 text-warn" : "bg-white/5 text-dim")}>
                          {late ? <CircleAlert className="h-3.5 w-3.5" /> : done ? (h.status === "listo" ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Minus className="h-3.5 w-3.5" />) : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{d.label} {!h && <span className={clsx("ml-1 text-xs font-normal", d.level === "obligatorio" ? "text-warn" : "text-dim")}>{levelLabels[d.level]}</span>}</p>
                          {h ? (
                            <p className="mt-0.5 text-xs leading-relaxed break-words text-mist">
                              {h.status === "no_aplica" ? `No aplica: ${h.notes}` : [`N.º ${h.number}`, h.issuedOn && `expedido el ${formatDate(h.issuedOn)}`, h.issuer, h.notes].filter(Boolean).join(" · ")}
                              {h.expiresOn && <span className={late ? "text-bad" : ""}> · {late ? "venció" : "vence"} el {formatDate(h.expiresOn)}</span>}
                              {h.code && <span className="mt-0.5 block font-mono text-[11px] break-all text-dim">{d.code} {h.code}</span>}
                              {h.url && <a href={h.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-gold hover:underline">Ver archivo <ExternalLink className="h-3 w-3" /></a>}
                            </p>
                          ) : (
                            <p className="mt-0.5 text-xs leading-relaxed text-mist">{d.who} {d.why}{d.source && <> <a href={d.source} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-gold hover:underline">Ver norma</a></>}</p>
                          )}
                        </div>
                        {canEdit && (
                          <span className="flex shrink-0 items-center gap-1">
                            {h && <DeleteButton compact action={deleteDocumentAction} id={h.id} name={d.label} detail="Se borran los datos de este documento en la venta." />}
                            <DocButton saleId={s.id} kind={d.kind} label={d.label} code={d.code} expires={d.expires} value={h} />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Section>
            );
          })}

          {live && (
            <Section title="Viaje de los animales">
              <div className="flex items-start justify-between gap-4">
                <dl className="grid min-w-0 flex-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                  <Fact label="Origen" value={[t.originFarm, t.originPlace].filter(Boolean).join(" · ")} extra={t.originRspp ? `Registro ICA ${t.originRspp}` : "Falta el registro sanitario del predio"} warn={!t.originRspp} />
                  <Fact label="Destino" value={[t.destFarm, t.destPlace].filter(Boolean).join(" · ")} extra={t.destRspp ? `Registro ICA ${t.destRspp}` : undefined} />
                  <Fact label="Vehículo y conductor" value={[t.plate, t.driver].filter(Boolean).join(" · ")} extra={[t.driverDoc && `C.C. ${t.driverDoc}`, t.driverPhone, t.company].filter(Boolean).join(" · ")} />
                  <Fact label="Viaje" value={[t.date && formatDate(t.date), t.purpose && purposes[t.purpose]].filter(Boolean).join(" · ")} extra={t.notes} />
                </dl>
                {canEdit && <TransportButton saleId={s.id} value={t} />}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-dim">El vehículo y el conductor deben estar registrados ante el ICA. La guía vale solo para el origen, el destino y el vehículo que diga.{t.purpose === "sacrificio" ? " La cuota de fomento ganadero se paga en la planta de beneficio, no en esta venta." : ""}</p>
            </Section>
          )}
        </div>

        <aside className="space-y-4">
          <Section title="Valor" className="md:!p-5"><SaleTotals m={math} /></Section>
          <Section title="Pagos" className="md:!p-5">
            {s.status !== "cancelada" && (
              <div className="flex items-end justify-between gap-3">
                <div><p className="text-xs text-mist">Saldo</p><p className={clsx("font-display text-2xl tabular-nums", s.balance > 0 ? "text-ivory" : "text-ok")}>{formatCop(s.balance)}</p></div>
                {canEdit && s.balance > 0 && <PaymentButton saleId={s.id} balance={s.balance} method={s.paymentMethod} />}
              </div>
            )}
            {s.receivable > 0 && s.status !== "cancelada" && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-ok" style={{ width: `${Math.min(100, (s.paid / s.receivable) * 100)}%` }} /></div>}
            {s.dueDate && s.balance > 0 && <p className={clsx("mt-2 text-xs", s.overdue ? "text-bad" : "text-mist")}>Fecha límite: {formatDate(s.dueDate)}</p>}
            {s.payments.length ? (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {[...s.payments].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                    <span className="min-w-0"><span className="block font-semibold tabular-nums">{formatCop(p.amountCop)}</span><span className="block text-xs break-words text-mist">{[formatDate(p.date), p.method, p.reference].filter(Boolean).join(" · ")}</span></span>
                    {admin && <DeleteButton compact action={deletePaymentAction} id={p.id} name={`el pago de ${formatCop(p.amountCop)}`} detail={s.status === "pagada" ? "El saldo vuelve a quedar pendiente y la venta pasa a Reservada." : "El saldo vuelve a quedar pendiente."} />}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-mist">Aún no hay pagos.</p>}
          </Section>
          <Section title="Para imprimir o enviar" className="md:!p-5">
            <ul className="-my-1">
              {papers.map(([k, label]) => <li key={k}><Link href={`/admin/ventas/${s.id}/documento?tipo=${k}`} className="flex min-h-11 items-center gap-2.5 text-sm hover:text-gold"><FileText className="h-4 w-4 text-mist" strokeWidth={1.7} /> {label}</Link></li>)}
            </ul>
            {!seller.legalName && admin && <p className="mt-3 text-xs leading-relaxed text-warn">Faltan sus datos de vendedor. <Link href="/admin/configuracion?ver=ventas" className="underline">Completarlos</Link></p>}
          </Section>
          <Section title="Cliente" className="md:!p-5">
            <Link href={`/admin/clientes/${s.client.id}`} className="font-medium hover:text-gold">{s.client.fullName}</Link>
            <p className="mt-1 text-xs leading-relaxed text-mist">{[s.client.docNumber && `${s.client.docType ?? "Doc."} ${s.client.docNumber}`, s.client.farmName, [s.client.city, s.client.department].filter(Boolean).join(", "), s.client.phone, s.client.email].filter(Boolean).map((x) => <span key={x as string} className="block break-words">{x}</span>)}</p>
            {!s.client.docNumber && <p className="mt-2 text-xs text-warn">Falta el documento de identidad: se necesita para la factura y las guías.</p>}
          </Section>
          {s.agent && s.commission && (
            <Section title="Comisión" className="md:!p-5">
              <p className="font-semibold tabular-nums">{formatCop(s.commission.amountCop)}</p>
              <p className="mt-0.5 text-xs text-mist">{canEdit ? <Link href={`/admin/comisionistas/${s.agent.id}`} className="hover:text-gold">{s.agent.fullName}</Link> : s.agent.fullName} · {bpsText(s.commission.rateBps)} · {commissionLabels[s.commission.status]}</p>
            </Section>
          )}
          {s.notes && <Section title="Notas" className="md:!p-5"><p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-mist">{s.notes}</p></Section>}
        </aside>
      </div>
    </>
  );
}

function Notice({ children, bad }: { children: React.ReactNode; bad?: boolean }) {
  return <p className={clsx("mb-4 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm", bad ? "bg-bad/10 text-bad" : "bg-warn/10 text-warn")}><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>{children}</span></p>;
}
function Fact({ label, value, extra, warn }: { label: string; value?: string; extra?: string; warn?: boolean }) {
  return <div className="min-w-0"><dt className="text-xs text-mist">{label}</dt><dd className="mt-0.5 break-words">{value || "Sin definir"}{extra && <span className={clsx("block text-xs", warn ? "text-warn" : "text-mist")}>{extra}</span>}</dd></div>;
}
