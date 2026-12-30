import { ok, options, searchParams, withApiKey } from "@/server/api";
import { listCommissions } from "@/server/agents";

const STATUSES = ["proyectada", "por_pagar", "pagada", "anulada"];

/** Comisiones (filtrables por ?status= y ?agentId=). */
export const GET = withApiKey("commissions:read", async ({ req }) => {
  const sp = searchParams(req);
  const status = sp.status;
  const agentId = sp.agentId;
  const rows = await listCommissions({
    status: status && STATUSES.includes(status) ? status : undefined,
    agentId: agentId && /^[0-9a-f-]{36}$/.test(agentId) ? agentId : undefined,
  });
  return ok(req, {
    data: rows.map((c) => ({
      id: c.id,
      status: c.status,
      amountCop: c.amountCop,
      baseCop: c.baseCop,
      ratePct: c.rateBps / 100,
      dueAt: c.dueAt,
      paidAt: c.paidAt,
      paymentRef: c.paymentRef,
      agent: { id: c.agent.id, code: c.agent.code, fullName: c.agent.fullName },
      sale: { id: c.sale.id, date: c.sale.saleDate, status: c.sale.status },
      client: { id: c.client.id, fullName: c.client.fullName },
      animal: c.items[0] ? { id: c.items[0].animal.id, name: c.items[0].animal.name, slug: c.items[0].animal.slug } : null,
      items: c.items.map((i) => ({ animalId: i.animal.id, name: i.animal.name, quantity: i.quantity })),
    })),
  });
});
export const OPTIONS = options;
