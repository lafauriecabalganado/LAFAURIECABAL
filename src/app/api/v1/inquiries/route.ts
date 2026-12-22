import { z } from "zod";
import { ok, options, searchParams, withApiKey } from "@/server/api";
import { listInquiries } from "@/server/services";

const query = z.object({ status: z.enum(["nueva", "en_gestion", "convertida", "descartada"]).optional() });

export const GET = withApiKey("inquiries:read", async ({ req }) => {
  const { status } = query.parse(searchParams(req));
  return ok(req, { data: await listInquiries(status) });
});
export const OPTIONS = options;
