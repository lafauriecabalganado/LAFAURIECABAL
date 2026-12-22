import { listBreeds } from "@/server/services";
import { ok, options, withApiKey } from "@/server/api";

export const GET = withApiKey("breeds:read", async ({ req }) => ok(req, { data: await listBreeds() }));
export const OPTIONS = options;
