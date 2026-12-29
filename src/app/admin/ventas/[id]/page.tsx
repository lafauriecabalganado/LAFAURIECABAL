import { notFound } from "next/navigation";
import { deleteSaleAction } from "@/app/admin/actions";
import { DeleteButton } from "@/components/admin/crud";
import { SaleForm } from "@/components/admin/sale-form";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { agentOptions } from "@/server/agents";
import { getSale, listAnimals, listClients } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Editar venta" };

export default async function EditSale({ params }: PageProps<"/admin/ventas/[id]">) {
  const user = await requireUser("vendedor");
  const { id } = await params;
  const sale = /^[0-9a-f-]{36}$/.test(id) ? await getSale(id) : null;
  if (!sale) notFound();
  const [clients, animals, agents] = await Promise.all([listClients({ limit: 1000 }), listAnimals({ limit: 1000 }), agentOptions()]);
  return (
    <>
      <PageHeader
        title="Editar venta"
        subtitle={`${sale.client.fullName} · ${sale.animal.name}`}
        action={hasRole(user, "admin") && <DeleteButton action={deleteSaleAction} id={sale.id} name="esta venta" back="/admin/ventas" detail={`${sale.animal.name} para ${sale.client.fullName}. El inventario se devuelve y su comisión sin pagar se borra. No se puede deshacer.`} />}
      />
      <SaleForm
        sale={{ ...sale, commissionPaid: sale.commission?.status === "pagada", commissionBps: sale.commission?.rateBps ?? null }}
        clients={clients.items.map((c) => ({ id: c.id, label: `${c.fullName}${c.city ? ` · ${c.city}` : ""}`, agentId: c.agentId }))}
        agents={agents.filter((a) => a.active || a.id === sale.agentId)}
        animals={animals.items
          .filter((a) => a.id === sale.animalId || (a.status !== "vendido" && a.status !== "no_disponible"))
          .map((a) => ({ id: a.id, label: `${a.name} · ${a.breed.name} · ${labels.productType[a.productType]}`, price: a.priceCop, units: a.units }))}
      />
    </>
  );
}
