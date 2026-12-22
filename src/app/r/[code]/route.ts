import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { clientIp, hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { REF_COOKIE, REF_DAYS } from "@/lib/referral";
import { AGENT_CODE } from "@/lib/validation";
import { findActiveAgentByCode, recordClick } from "@/server/agents";

/**
 * Link de comisionista: /r/<código>[?a=<ficha>|?to=/razas]
 * Registra la visita, guarda la atribución en una cookie propia (solo el código, sin datos personales)
 * y lleva a la persona al sitio. Un código inválido o inactivo redirige sin marcar nada.
 */
const SLUG = /^[a-z0-9-]{1,140}$/;
const PATHS = /^\/(?:catalogo|razas|contacto)?(?:\/[a-z0-9-]{1,140})?$/;

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code: raw } = await ctx.params;
  const code = raw.toLowerCase();
  const url = new URL(req.url);
  const a = url.searchParams.get("a");
  const to = url.searchParams.get("to");
  const dest = a && SLUG.test(a) ? `/catalogo/${a}` : to && PATHS.test(to) ? to : "/";
  const res = NextResponse.redirect(new URL(dest, url.origin), 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");

  if (!AGENT_CODE.test(code)) return res;
  const ipHash = hashIp(clientIp(req.headers));
  if (!rateLimit(`ref:${ipHash}`, 60, 60_000).ok) return res;

  const agent = await findActiveAgentByCode(code);
  if (!agent) return res;

  const animal = a && SLUG.test(a) ? await db.query.animals.findFirst({ where: eq(t.animals.slug, a), columns: { id: true } }) : null;
  const ua = req.headers.get("user-agent") ?? "";
  if (!/bot|crawl|spider|preview|facebookexternalhit|whatsapp/i.test(ua)) {
    await recordClick({
      agentId: agent.id,
      path: dest,
      animalId: animal?.id,
      ipHash,
      device: /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop",
    });
  }
  // Último link gana: si la persona entra por el link de otro comisionista, la atribución pasa a ese.
  res.cookies.set(REF_COOKIE, agent.code, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: REF_DAYS * 86_400,
  });
  return res;
}
