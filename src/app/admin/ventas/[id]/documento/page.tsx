/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { SheetActions } from "@/components/admin/sheet-actions";
import { PageHeader } from "@/components/admin/ui";
import { brand } from "@/lib/brand";
import { formatCop, formatDate, labels } from "@/lib/format";
import { docsFor, purposes, saleDocs, saleNumber } from "@/lib/sale-docs";
import { bpsText, isLive, ivaKinds } from "@/lib/tax";
import { getFiscal } from "@/server/fiscal";
import { getSale } from "@/server/sales";
import { requireUser } from "@/server/session";

export const metadata = { title: "Documento de venta" };

const types = {
  cotizacion: { label: "Cotización", title: "Cotización" },
  compraventa: { label: "Compraventa", title: "Documento de compraventa" },
  entrega: { label: "Acta de entrega", title: "Acta de entrega" },
  cuenta: { label: "Estado de cuenta", title: "Estado de cuenta" },
} as const;
type Type = keyof typeof types;

const H = ({ children }: { children: React.ReactNode }) => <h3 className="mt-6 mb-2 text-[11px] font-bold tracking-widest text-[#8d6b2f] uppercase">{children}</h3>;
const Party = ({ role, lines }: { role: string; lines: (string | null | undefined | false)[] }) => (
  <div><p className="text-[9.5px] font-semibold text-[#8d6b2f]">{role}</p>{lines.filter(Boolean).map((l, i) => <p key={i} className={i ? "text-[11px] text-neutral-600" : "text-[13px] font-semibold"}>{l}</p>)}</div>
);
const Sign = ({ role, name, doc }: { role: string; name?: string | null; doc?: string | null }) => (
  <div className="pt-14"><div className="border-t border-neutral-500 pt-1.5 text-[11px]"><p className="font-semibold">{name || role}</p><p className="text-neutral-600">{doc || "Documento:"}</p>{name && <p className="text-neutral-600">{role}</p>}</div></div>
);

/** Documentos propios de la venta. No reemplazan la factura electrónica ni los que expiden el ICA y el gremio ganadero. */
export default async function SalePaper({ params, searchParams }: PageProps<"/admin/ventas/[id]/documento">) {
  await requireUser("vendedor");
  const [{ id }, { tipo }] = await Promise.all([params, searchParams]);
  const [s, { seller }] = await Promise.all([getSale(id), getFiscal()]);
  if (!s) notFound();
  const type: Type = typeof tipo === "string" && tipo in types ? (tipo as Type) : "cotizacion";
  const ref = saleNumber(s.number);
  const name = seller.legalName || brand.name;
  const live = s.items.some((i) => isLive(i.animal.productType));
  const money = type !== "entrega";
  const missing = [!seller.legalName && "su nombre o razón social", !seller.docNumber && "su NIT o cédula", !s.client.docNumber && "el documento del cliente", type === "compraventa" && !seller.signer && "quién firma"].filter(Boolean);
  const clientPlace = [s.client.city, s.client.department].filter(Boolean).join(", ");
  const sellerPlace = [seller.municipality, seller.department].filter(Boolean).join(", ");
  const sellerDoc = seller.docNumber && `${seller.docType} ${seller.docNumber}`;
  const clientDoc = s.client.docNumber && `${s.client.docType ?? "Documento"} ${s.client.docNumber}`;
  const papers = docsFor(s.context).flatMap((d) => { const h = s.documents.find((x) => x.kind === d.kind && x.status === "listo"); return h ? [h] : []; });
  const t = s.transport;
  const message = [
    `*${types[type].title} ${ref}* · ${name}`,
    ...s.items.map((i) => `• ${i.quantity > 1 ? `${i.quantity} × ` : ""}${i.animal.name} (${i.animal.breed.name})${money ? `: ${formatCop(i.priceCop * i.quantity)}` : ""}`),
    money && `Total: ${formatCop(s.totalCop)}`,
    type === "cuenta" && `Saldo: ${formatCop(s.balance)}`,
    type === "cotizacion" && s.validUntil && `Válida hasta el ${formatDate(s.validUntil)}`,
  ].filter(Boolean).join("\n");

  return (
    <>
      <PageHeader
        title={types[type].title} subtitle={`${ref} · ${s.client.fullName}`}
        action={<div className="flex flex-wrap gap-2"><Link href={`/admin/ventas/${s.id}`} className="btn btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> Venta</Link><SheetActions message={message} fileName={`${types[type].title} ${ref}`} /></div>}
      />
      <nav aria-label="Documento" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(Object.keys(types) as Type[]).map((k) => <Link key={k} href={`?tipo=${k}`} aria-current={k === type ? "page" : undefined} className={clsx("chip !min-h-11 shrink-0 !px-4 md:!min-h-9", k === type && "!bg-gold !text-ink")}>{types[k].label}</Link>)}
      </nav>
      {missing.length > 0 && <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>Falta {missing.join(", ")}. Sus datos se llenan en <Link href="/admin/configuracion?ver=ventas" className="underline">Configuración</Link>.</span></p>}

      <div className="overflow-x-auto rounded-2xl print:overflow-visible">
        <article className="print-sheet w-[760px] bg-white p-10 text-neutral-900 lg:mx-auto">
          <header className="flex items-start justify-between gap-6 border-b-2 border-[#c8a15a] pb-5">
            <div className="flex items-center gap-4">
              <img src="/images/marca/silueta.png" alt="" className="h-[62px]" />
              <div>
                <p className="font-display text-[22px] leading-tight">{name}</p>
                <p className="mt-1 text-[11px] text-neutral-600">{[sellerDoc, sellerPlace].filter(Boolean).join(" · ")}</p>
                <p className="text-[11px] text-neutral-600">{[seller.phone, seller.email].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <div className="shrink-0 text-right"><p className="text-[10px] font-semibold tracking-[0.2em] text-[#8d6b2f] uppercase">{types[type].title}</p><p className="mt-1 text-xl font-bold">{ref}</p><p className="text-[11px] text-neutral-600">{formatDate(s.saleDate)}</p></div>
          </header>

          <div className="mt-5 grid grid-cols-2 gap-6">
            <Party role={type === "cotizacion" ? "Preparada para" : "Comprador"} lines={[s.client.fullName, clientDoc, s.client.farmName, clientPlace, s.client.phone]} />
            {type === "cotizacion" ? <Party role="Condiciones" lines={[s.validUntil ? `Válida hasta el ${formatDate(s.validUntil)}` : "Sujeta a disponibilidad", s.paymentMethod && `Forma de pago: ${s.paymentMethod.toLowerCase()}`]} />
              : <Party role="Vendedor" lines={[name, sellerDoc, seller.farm, sellerPlace, seller.phone]} />}
          </div>

          <H>{live ? "Animales y productos" : "Productos"}</H>
          <table className="w-full border-collapse text-[11.5px] [&_td]:border-b [&_td]:border-neutral-200 [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top [&_th]:border-b [&_th]:border-neutral-400 [&_th]:py-2 [&_th]:pr-3 [&_th]:text-left">
            <thead><tr><th>Descripción</th><th>Identificación</th><th className="!text-right">Cant.</th>{money && <><th className="!text-right">Precio</th><th>IVA</th><th className="!pr-0 !text-right">Valor</th></>}</tr></thead>
            <tbody>
              {s.items.map((i) => {
                const a = i.animal;
                return (
                  <tr key={i.id}>
                    <td><b>{a.name}</b><br /><span className="text-neutral-600">{[labels.productType[a.productType], a.breed.name, isLive(a.productType) && labels.sex[a.sex], isLive(a.productType) && a.color].filter(Boolean).join(" · ")}{isLive(a.productType) && a.birthDate ? ` · nació el ${formatDate(a.birthDate)}` : ""}{type === "entrega" && a.weightKg ? ` · ${Number(a.weightKg).toLocaleString("es-CO")} kg` : ""}</span></td>
                    <td>{[a.registration && `Reg. ${a.registration}`, a.traceId && `DIN ${a.traceId}`, a.eid && `Chip ${a.eid}`].filter(Boolean).map((x) => <span key={x as string} className="block whitespace-nowrap">{x}</span>)}</td>
                    <td className="text-right tabular-nums">{i.quantity}</td>
                    {money && <><td className="text-right whitespace-nowrap tabular-nums">{formatCop(i.priceCop)}</td><td>{i.ivaKind === "gravado" ? bpsText(i.ivaBps) : ivaKinds[i.ivaKind].replace(" (0 %)", "")}</td><td className="!pr-0 text-right whitespace-nowrap tabular-nums">{formatCop(i.priceCop * i.quantity)}</td></>}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {money && (
            <dl className="mt-3 ml-auto w-[300px] text-[12px]">
              {([
                s.discountCop > 0 && ["Descuento", -s.discountCop], ["Subtotal", s.subtotalCop], ["IVA", s.ivaCop], s.freightCop > 0 && ["Flete", s.freightCop],
              ].filter(Boolean) as [string, number][]).map(([k, v]) => <div key={k} className="flex justify-between py-1"><dt className="text-neutral-600">{k}</dt><dd className="tabular-nums">{v < 0 ? "−" : ""}{formatCop(Math.abs(v))}</dd></div>)}
              <div className="mt-1 flex justify-between border-t border-neutral-400 pt-2 text-[14px] font-bold"><dt>Total</dt><dd className="tabular-nums">{formatCop(s.totalCop)}</dd></div>
              {s.withheldCop > 0 && type !== "compraventa" && <><div className="flex justify-between py-1"><dt className="text-neutral-600">Retenciones del comprador</dt><dd className="tabular-nums">−{formatCop(s.withheldCop)}</dd></div><div className="flex justify-between font-semibold"><dt>Neto por pagar</dt><dd className="tabular-nums">{formatCop(s.receivable)}</dd></div></>}
            </dl>
          )}

          {type === "cuenta" && (
            <>
              <H>Pagos recibidos</H>
              {s.payments.length ? <ul className="text-[12px]">{s.payments.map((p) => <li key={p.id} className="flex justify-between border-b border-neutral-200 py-1.5"><span>{[formatDate(p.date), p.method, p.reference].filter(Boolean).join(" · ")}</span><span className="tabular-nums">{formatCop(p.amountCop)}</span></li>)}</ul> : <p className="text-[12px] text-neutral-600">Sin pagos registrados.</p>}
              <p className="mt-4 flex justify-between rounded-lg bg-neutral-100 px-4 py-3 text-[14px] font-bold"><span>Saldo{s.dueDate && s.balance > 0 ? ` (vence el ${formatDate(s.dueDate)})` : ""}</span><span className="tabular-nums">{formatCop(s.balance)}</span></p>
            </>
          )}
          {(type === "cotizacion" || type === "cuenta") && seller.payTo && <><H>Dónde pagar</H><p className="text-[12px] whitespace-pre-wrap">{seller.payTo}</p></>}

          {(type === "compraventa" || type === "entrega") && live && (
            <>
              <H>Entrega y movilización</H>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[12px]">
                {([
                  ["Origen", [t.originFarm, t.originPlace, t.originRspp && `Registro ICA ${t.originRspp}`]], ["Destino", [t.destFarm, t.destPlace, t.destRspp && `Registro ICA ${t.destRspp}`]],
                  ["Vehículo y conductor", [t.plate, t.driver, t.driverDoc && `C.C. ${t.driverDoc}`]], ["Fecha y finalidad", [t.date && formatDate(t.date), t.purpose && purposes[t.purpose]]],
                ] as [string, (string | undefined | false | "")[]][]).map(([k, v]) => <div key={k}><dt className="text-[9.5px] font-semibold text-[#8d6b2f]">{k}</dt><dd>{v.filter(Boolean).join(" · ") || "____________________"}</dd></div>)}
              </dl>
            </>
          )}
          {(type === "compraventa" || type === "entrega") && papers.length > 0 && (
            <><H>Documentos que acompañan</H><ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11.5px]">{papers.map((d) => <li key={d.id}>{saleDocs[d.kind].label}: <b>{d.number}</b>{d.expiresOn ? ` (vence ${formatDate(d.expiresOn)})` : ""}</li>)}</ul></>
          )}
          {type === "compraventa" && (
            <>
              <H>Acuerdos</H>
              <ol className="list-decimal space-y-1.5 pl-5 text-[12px] leading-relaxed">
                <li>El vendedor vende y el comprador compra lo descrito en este documento por un total de <b>{formatCop(s.totalCop)}</b>.</li>
                <li>Pago: {s.paymentMethod ? s.paymentMethod.toLowerCase() : "____________________"}. {s.paid > 0 ? `Recibido a la fecha: ${formatCop(s.paid)}. ` : ""}{s.balance > 0 ? `Saldo: ${formatCop(s.balance)}${s.dueDate ? `, a más tardar el ${formatDate(s.dueDate)}` : ""}.` : "El valor está pagado por completo."}</li>
                <li>El vendedor declara que es dueño de lo que vende y que está libre de embargos, prendas y pleitos.</li>
                {live && seller.brand && <li>Marca o hierro del vendedor: {seller.brand}.</li>}
              </ol>
            </>
          )}
          {type === "entrega" && <p className="mt-6 text-[12px] leading-relaxed">El comprador recibe {live ? "los animales y productos descritos" : "los productos descritos"} después de revisar su identificación, cantidad y estado.<br /><br />Observaciones: ______________________________________________________________________________</p>}
          {type !== "entrega" && s.notes && <><H>Notas</H><p className="text-[12px] whitespace-pre-wrap">{s.notes}</p></>}
          {(type === "cotizacion" || type === "compraventa") && seller.terms && <><H>Condiciones</H><p className="text-[11.5px] leading-relaxed whitespace-pre-wrap">{seller.terms}</p></>}
          {(type === "compraventa" || type === "entrega") && <div className="grid grid-cols-2 gap-12"><Sign role="Vendedor" name={seller.signer || seller.legalName} doc={seller.signerDoc || sellerDoc} /><Sign role="Comprador" name={s.client.fullName} doc={clientDoc} /></div>}
          <p className="mt-8 border-t border-neutral-200 pt-3 text-[9.5px] leading-relaxed text-neutral-500">Este documento no es una factura{live ? " ni reemplaza el bono de venta, la guía de transporte ganadero o la guía sanitaria de movilización del ICA" : ""}.</p>
        </article>
      </div>
      {type === "compraventa" && <p className="mx-auto mt-4 max-w-[760px] text-xs leading-relaxed text-mist">Es un modelo básico. Antes de usarlo en negocios grandes, páselo por su abogado.</p>}
    </>
  );
}
