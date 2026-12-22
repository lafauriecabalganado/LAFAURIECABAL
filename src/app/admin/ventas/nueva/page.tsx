import { SaleForm } from "@/components/admin/sale-form";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { listAnimals, listClients } from "@/server/services";
import { agentOptions } from "@/server/agents";
import { requireUser } from "@/server/session";

export const metadata = { title: "Nueva venta" };

export default async function NewSale({ searchParams }: PageProps<"/admin/ventas/nueva">) {
  await requireUser("vendedor");
  const sp = await searchParams;
  const [clients, animals, agents] = await Promise.all([listClients({ limit: 1000 }), listAnimals({ limit: 1000 }), agentOptions()]);
  return (
    <>
      <PageHeader title="Registrar venta" subtitle="Cotización, reserva o venta cerrada." />
      <SaleForm
        clientId={typeof sp.cliente === "string" ? sp.cliente : undefined}
        clients={clients.items.map((c) => ({ id: c.id, label: `${c.fullName}${c.city ? ` · ${c.city}` : ""}`, agentId: c.agentId }))}
        agents={agents.filter((a) => a.active)}
        animals={animals.items
          .filter((a) => a.status !== "vendido" && a.status !== "no_disponible")
          .map((a) => ({ id: a.id, label: `${a.name} · ${a.breed.name} · ${labels.productType[a.productType]}`, price: a.priceCop, units: a.units }))}
      />
    </>
  );
}
