import { ok, options, withApiKey } from "@/server/api";
import { apiAgents } from "@/server/agents";

/** Comisionistas con sus métricas (visitas, consultas, ventas y comisiones por estado). */
export const GET = withApiKey("agents:read", async ({ req }) => ok(req, { data: await apiAgents() }));
export const OPTIONS = options;
