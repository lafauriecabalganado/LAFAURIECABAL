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
      animal: { id: c.animal.id, name: c.animal.name, slug: c.animal.slug },
    })),
  });
});
export const OPTIONS = options;
