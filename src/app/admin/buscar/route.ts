import { getCurrentUser } from "@/server/session";
import { searchAll } from "@/server/search";

/** Resultados del buscador general. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sesión expirada" }, { status: 401 });
  const hits = await searchAll(new URL(req.url).searchParams.get("q") ?? "", user);
  return Response.json({ hits }, { headers: { "cache-control": "no-store" } });
}
