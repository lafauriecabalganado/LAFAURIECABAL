import { notFound } from "next/navigation";
import { SaleForm } from "@/components/admin/sale-form";
import { PageHeader } from "@/components/admin/ui";
import { saleNumber } from "@/lib/sale-docs";
import { saleFormData } from "@/server/sale-form-data";
import { getSale } from "@/server/sales";
import { requireUser } from "@/server/session";

export const metadata = { title: "Editar venta" };

export default async function EditSale({ params }: PageProps<"/admin/ventas/[id]/editar">) {
  await requireUser("vendedor");
  const sale = await getSale((await params).id);
  if (!sale) notFound();
  const data = await saleFormData(sale);
  return (
    <>
      <PageHeader title={`Editar ${saleNumber(sale.number)}`} subtitle={sale.client.fullName} />
      <SaleForm
        {...data}
        sale={{
          id: sale.id, clientId: sale.clientId, status: sale.status, saleDate: sale.saleDate, validUntil: sale.validUntil, dueDate: sale.dueDate, paymentMethod: sale.paymentMethod, notes: sale.notes,
          discountCop: sale.discountCop, freightCop: sale.freightCop, tax: sale.tax, agentId: sale.agentId, commissionBps: sale.commission?.rateBps ?? null, commissionPaid: sale.commission?.status === "pagada",
          items: sale.items.map((i) => ({ animalId: i.animalId, quantity: i.quantity, priceCop: i.priceCop, ivaKind: i.ivaKind, ivaBps: i.ivaBps })),
        }}
      />
    </>
  );
}
