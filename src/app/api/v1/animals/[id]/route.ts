import { animalInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, problem, readJson, withApiKey } from "@/server/api";
import { internalAnimal } from "@/server/serialize";
import { deleteAnimal, getAnimal, saveAnimal } from "@/server/services";

type P = { id: string };

export const GET = withApiKey<P>("animals:read", async ({ req, params }) => {
  const a = await getAnimal(params.id);
  return a ? ok(req, { data: internalAnimal(a) }) : problem(req, 404, "No encontrado");
});

export const PATCH = withApiKey<P>("animals:write", async ({ req, params, actor, ipHash }) => {
  const current = await getAnimal(params.id);
  if (!current) return problem(req, 404, "No encontrado");
  const patch = await readJson(req, animalInput.partial());
  const merged = animalInput.parse({
    ...current,
    weightKg: current.weightKg == null ? null : Number(current.weightKg),
    ...patch,
  });
  await saveAnimal(merged, null, current.id);
  await audit({ type: "api_key", id: actor.keyId }, "animal.update", { type: "animal", id: current.id }, { fields: Object.keys(patch) }, ipHash);
  return ok(req, { data: internalAnimal((await getAnimal(current.id))!) });
});

export const DELETE = withApiKey<P>("animals:write", async ({ req, params, actor, ipHash }) => {
  const current = await getAnimal(params.id);
  if (!current) return problem(req, 404, "No encontrado");
  const r = await deleteAnimal(current.id);
  await audit({ type: "api_key", id: actor.keyId }, r.archived ? "animal.archive" : "animal.delete", { type: "animal", id: current.id }, {}, ipHash);
  return ok(req, { data: { id: current.id, archived: r.archived } });
});

export const OPTIONS = options;
