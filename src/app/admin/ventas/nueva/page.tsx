import { SaleForm } from "@/components/admin/sale-form";
import { PageHeader } from "@/components/admin/ui";
import { saleFormData } from "@/server/sale-form-data";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nueva venta" };

export default async function NewSale({ searchParams }: PageProps<"/admin/ventas/nueva">) {
  await requireUser("vendedor");
  const [{ cliente }, data] = await Promise.all([searchParams, saleFormData()]);
  return (
    <>
      <PageHeader title="Nueva venta" subtitle="Cotización, reserva o venta cerrada, con uno o varios animales." />
      <SaleForm {...data} clientId={typeof cliente === "string" ? cliente : undefined} />
    </>
  );
}
