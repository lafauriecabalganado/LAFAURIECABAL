import { z } from "zod";
import { clientIp, hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { ok, problem, searchParams } from "@/server/api";
import { publicAnimal } from "@/server/serialize";
import { listAnimals } from "@/server/services";

/** Catálogo público (solo lo publicado). Sin llave; limitado por IP. Útil para portales aliados. */
const query = z.object({
  q: z.string().max(100).optional(),
  breed: z.string().max(80).optional(),
  sex: z.enum(["macho", "hembra"]).optional(),
  productType: z.enum(["ejemplar", "embrion", "pajilla", "prenez"]).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

export async function GET(req: Request) {
  const rl = rateLimit(`public-catalog:${hashIp(clientIp(req.headers))}`, 60, 60_000);
  if (!rl.ok) return problem(req, 429, "Demasiadas solicitudes");
  const parsed = query.safeParse(searchParams(req));
  if (!parsed.success) return problem(req, 422, "Parámetros inválidos");
  const r = await listAnimals({ ...parsed.data, publishedOnly: true });
  return ok(req, { data: r.items.map(publicAnimal), meta: { total: r.total, page: r.page, pages: r.pages } }, {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}
