import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { SalePaper, paperTypes, type PaperType } from "@/components/admin/sale-paper";
import { SheetActions } from "@/components/admin/sheet-actions";
import { PageHeader } from "@/components/admin/ui";
import { brand } from "@/lib/brand";
import { formatCop, formatDate } from "@/lib/format";
import { intlPhone } from "@/lib/ranchers";
import { saleNumber } from "@/lib/sale-docs";
import { getFiscal } from "@/server/fiscal";
import { getSale } from "@/server/sales";
import { requireUser } from "@/server/session";

export const metadata = { title: "Documento de venta" };

/** Documentos propios de la venta. No reemplazan la factura electrónica ni los que expiden el ICA y el gremio ganadero. */
export default async function SaleDocument({ params, searchParams }: PageProps<"/admin/ventas/[id]/documento">) {
  await requireUser("vendedor");
  const [{ id }, { tipo }] = await Promise.all([params, searchParams]);
  const [s, { seller }] = await Promise.all([getSale(id), getFiscal()]);
  if (!s) notFound();
  const type: PaperType = typeof tipo === "string" && tipo in paperTypes ? (tipo as PaperType) : "cotizacion";
  const ref = saleNumber(s.number);
  const name = seller.legalName || brand.name;
  const money = type !== "entrega";
  const missing = [!seller.legalName && "su nombre o razón social", !seller.docNumber && "su NIT o cédula", !s.client.docNumber && "el documento del cliente", type === "compraventa" && !seller.signer && "quién firma"].filter(Boolean);
  const message = [
    `*${paperTypes[type].title} ${ref}* · ${name}`,
    ...s.items.map((i) => `• ${i.quantity > 1 ? `${i.quantity} × ` : ""}${i.animal.name} (${i.animal.breed.name})${money ? `: ${formatCop(i.priceCop * i.quantity)}` : ""}`),
    money && `Total: ${formatCop(s.totalCop)}`,
    type === "cuenta" && `Saldo: ${formatCop(s.balance)}`,
    type === "cotizacion" && s.validUntil && `Válida hasta el ${formatDate(s.validUntil)}`,
  ].filter(Boolean).join("\n");

  return (
    <>
      <PageHeader
        title={paperTypes[type].title} subtitle={`${ref} · ${s.client.fullName}`}
        action={<div className="flex flex-wrap gap-2"><Link href={`/admin/ventas/${s.id}`} className="btn btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> Venta</Link><SheetActions phone={intlPhone(s.client.phone)} message={message} fileName={`${paperTypes[type].title} ${ref}`} /></div>}
      />
      <nav aria-label="Documento" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {(Object.keys(paperTypes) as PaperType[]).map((k) => <Link key={k} href={`?tipo=${k}`} aria-current={k === type ? "page" : undefined} className={clsx("chip !min-h-11 shrink-0 !px-4 md:!min-h-9", k === type && "!bg-gold !text-ink")}>{paperTypes[k].label}</Link>)}
      </nav>
      {missing.length > 0 && <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-warn/10 px-4 py-3 text-sm text-warn"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>Falta {missing.join(", ")}. Sus datos se llenan en <Link href="/admin/configuracion?ver=ventas" className="underline">Configuración</Link>.</span></p>}

      <div className="overflow-x-auto rounded-2xl print:overflow-visible">
        <div className="print-sheet w-[760px] lg:mx-auto"><SalePaper sale={s} seller={seller} type={type} /></div>
      </div>
      {type === "compraventa" && <p className="mx-auto mt-4 max-w-[760px] text-xs leading-relaxed text-mist">Es un modelo básico. Antes de usarlo en negocios grandes, páselo por su abogado.</p>}
    </>
  );
}
