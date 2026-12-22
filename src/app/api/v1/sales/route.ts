import { z } from "zod";
import { saleInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, readJson, searchParams, withApiKey } from "@/server/api";
import { listSales, saveSale } from "@/server/services";

const query = z.object({
  status: z.enum(["cotizada", "reservada", "pagada", "entregada", "cancelada"]).optional(),
  clientId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const GET = withApiKey("sales:read", async ({ req }) => {
  const r = await listSales(query.parse(searchParams(req)));
  return ok(req, { data: r.items, meta: { total: r.total, page: r.page, limit: r.limit } });
});

export const POST = withApiKey("sales:write", async ({ req, actor, ipHash }) => {
  const input = await readJson(req, saleInput);
  const row = await saveSale(input, null);
  await audit({ type: "api_key", id: actor.keyId }, "sale.create", { type: "sale", id: row.id }, { status: row.status }, ipHash);
  return ok(req, { data: row }, { status: 201 });
});

export const OPTIONS = options;
