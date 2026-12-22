import { clientInput } from "@/lib/validation";
import { audit } from "@/server/audit";
import { ok, options, problem, readJson, withApiKey } from "@/server/api";
import { getClient, saveClient } from "@/server/services";

type P = { id: string };
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const GET = withApiKey<P>("clients:read", async ({ req, params }) => {
  const c = isUuid(params.id) ? await getClient(params.id) : null;
  return c ? ok(req, { data: c }) : problem(req, 404, "No encontrado");
});

export const PATCH = withApiKey<P>("clients:write", async ({ req, params, actor, ipHash }) => {
  const c = isUuid(params.id) ? await getClient(params.id) : null;
  if (!c) return problem(req, 404, "No encontrado");
  const patch = await readJson(req, clientInput.partial());
  const { sales: _s, interactions: _i, ...base } = c;
  void _s; void _i;
  const merged = clientInput.parse({ ...base, ...patch });
  const row = await saveClient(merged, null, c.id);
  await audit({ type: "api_key", id: actor.keyId }, "client.update", { type: "client", id: c.id }, { fields: Object.keys(patch) }, ipHash);
  return ok(req, { data: row });
});

export const OPTIONS = options;
