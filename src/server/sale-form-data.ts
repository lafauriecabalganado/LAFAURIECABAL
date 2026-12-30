import "server-only";
import { agentOptions } from "./agents";
import { getFiscal } from "./fiscal";
import { sellableAnimals } from "./sales";
import { listClients } from "./services";

/** Todo lo que necesita el formulario de venta. */
export async function saleFormData(sale?: { id: string; agentId: string | null }) {
  const [clients, animals, agents, { rules, seller }] = await Promise.all([listClients({ limit: 1000 }), sellableAnimals(sale?.id), agentOptions(), getFiscal()]);
  return {
    clients: clients.items.map((c) => ({ id: c.id, label: [c.fullName, c.docNumber, c.city].filter(Boolean).join(" · "), company: c.type === "empresa", agentId: c.agentId })).sort((a, b) => a.label.localeCompare(b.label, "es")),
    animals,
    agents: agents.filter((a) => a.active || a.id === sale?.agentId),
    rules, simple: seller.regime === "simple", quoteDays: seller.quoteDays,
  };
}
