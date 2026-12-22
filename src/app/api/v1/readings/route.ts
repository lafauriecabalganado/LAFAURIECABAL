import { readingInput } from "@/lib/validation";
import { interpret } from "@/lib/devices/parse";
import { audit } from "@/server/audit";
import { ok, options, readJson, withApiKey } from "@/server/api";
import { listReadings, recordReading } from "@/server/services";

export const GET = withApiKey("readings:read", async ({ req }) => {
  return ok(req, { data: await listReadings(100) });
});

/** Lectores fijos (antenas de panel en la manga) y pasarelas envían aquí sus lecturas. */
export const POST = withApiKey("readings:write", async ({ req, actor, ipHash }) => {
  const input = await readJson(req, readingInput);
  const parsed = interpret(input.raw ?? input.value, input.kind === "weight" ? "scale" : "auto");
  const kind = input.kind ?? parsed?.kind ?? "text";
  const value = kind === "eid" && parsed?.kind === "eid" ? parsed.value : input.value;
  const r = await recordReading({ value, raw: input.raw ?? input.value, kind, deviceId: input.deviceId, source: "api" });
  await audit({ type: "api_key", id: actor.keyId }, "reading.create", { type: "reading", id: r.reading.id }, { kind }, ipHash);
  return ok(req, { data: { id: r.reading.id, kind, value, animal: r.animal } }, { status: 201 });
});

export const OPTIONS = options;
