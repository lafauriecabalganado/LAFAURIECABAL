import { z } from "zod";
import { saleInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, readJson, searchParams, withApiKey } from "@/server/api";
import { listSales, saveSale, type FullSale } from "@/server/sales";

const query = z.object({
  status: z.enum(["cotizada", "reservada", "pagada", "entregada", "cancelada"]).optional(),
  clientId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Con un solo producto se conservan animal, quantity y priceCop en la raíz, como antes. */
function publicSale(s: FullSale) {
  const one = s.items.length === 1 ? s.items[0] : null;
  const animal = (i: FullSale["items"][number]) => ({ id: i.animal.id, name: i.animal.name, registration: i.animal.registration, productType: i.animal.productType });
  return {
    id: s.id, number: s.number, status: s.status, saleDate: s.saleDate, validUntil: s.validUntil, dueDate: s.dueDate, paymentMethod: s.paymentMethod,
    client: { id: s.client.id, fullName: s.client.fullName },
    items: s.items.map((i) => ({ animal: animal(i), quantity: i.quantity, priceCop: i.priceCop, iva: i.ivaKind, ivaPct: i.ivaBps / 100 })),
    ...(one ? { animal: animal(one), quantity: one.quantity, priceCop: one.priceCop } : {}),
    discountCop: s.discountCop, freightCop: s.freightCop, subtotalCop: s.subtotalCop, ivaCop: s.ivaCop, totalCop: s.totalCop, withheldCop: s.withheldCop, paidCop: s.paid, balanceCop: s.balance,
    agent: s.agent, commission: s.commission && { id: s.commission.id, amountCop: s.commission.amountCop, rateBps: s.commission.rateBps, status: s.commission.status },
    createdAt: s.createdAt, updatedAt: s.updatedAt,
  };
}

export const GET = withApiKey("sales:read", async ({ req }) => {
  const r = await listSales(query.parse(searchParams(req)));
  return ok(req, { data: r.items.map(publicSale), meta: { total: r.total, page: r.page, limit: r.limit } });
});

export const POST = withApiKey("sales:write", async ({ req, actor, ipHash }) => {
  const input = await readJson(req, saleInput);
  const row = await saveSale(input, null);
  await audit({ type: "api_key", id: actor.keyId }, "sale.create", { type: "sale", id: row.id }, { status: row.status }, ipHash);
  return ok(req, { data: row }, { status: 201 });
});

export const OPTIONS = options;
