import { z } from "zod";
import { clientStageKeys } from "@/lib/client-stages";
import { clientInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, readJson, searchParams, withApiKey } from "@/server/api";
import { listClients, saveClient } from "@/server/services";

const query = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(clientStageKeys).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const GET = withApiKey("clients:read", async ({ req }) => {
  const r = await listClients(query.parse(searchParams(req)));
  return ok(req, { data: r.items, meta: { total: r.total, page: r.page, limit: r.limit, pages: r.pages } });
});

export const POST = withApiKey("clients:write", async ({ req, actor, ipHash }) => {
  const input = await readJson(req, clientInput);
  const row = await saveClient(input, null);
  await audit({ type: "api_key", id: actor.keyId }, "client.create", { type: "client", id: row.id }, {}, ipHash);
  return ok(req, { data: row }, { status: 201 });
});

export const OPTIONS = options;
