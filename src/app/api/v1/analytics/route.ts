import { z } from "zod";
import { ok, options, searchParams, withApiKey } from "@/server/api";
import { analyticsSummary } from "@/server/services";

const query = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

export const GET = withApiKey("analytics:read", async ({ req }) => {
  const { days } = query.parse(searchParams(req));
  return ok(req, { data: await analyticsSummary(days) });
});
export const OPTIONS = options;
