import { z } from "zod";
import { animalInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, readJson, searchParams, withApiKey } from "@/server/api";
import { internalAnimal } from "@/server/serialize";
import { getAnimal, listAnimals, saveAnimal } from "@/server/services";

const query = z.object({
  q: z.string().max(100).optional(),
  breed: z.string().max(80).optional(),
  sex: z.enum(["macho", "hembra"]).optional(),
  productType: z.enum(["ejemplar", "embrion", "pajilla", "prenez"]).optional(),
  status: z.enum(["disponible", "reservado", "vendido", "no_disponible"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const GET = withApiKey("animals:read", async ({ req }) => {
  const f = query.parse(searchParams(req));
  const r = await listAnimals(f);
  return ok(req, { data: r.items.map(internalAnimal), meta: { total: r.total, page: r.page, limit: r.limit, pages: r.pages } });
});

export const POST = withApiKey("animals:write", async ({ req, actor, ipHash }) => {
  const input = await readJson(req, animalInput);
  const row = await saveAnimal(input, null);
  await audit({ type: "api_key", id: actor.keyId }, "animal.create", { type: "animal", id: row.id }, { via: "api" }, ipHash);
  const full = await getAnimal(row.id);
  return ok(req, { data: internalAnimal(full!) }, { status: 201 });
});

export const OPTIONS = options;
