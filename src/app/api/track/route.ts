import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db, t } from "@/db";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";
import { clientIp, hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { trackInput } from "@/lib/validation";

/**
 * Colector de analítica propia (first-party). Solo registra si el visitante aceptó
 * cookies analíticas. No guarda IP ni datos personales: un identificador aleatorio
 * de visitante (13 meses) y de sesión (30 min).
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return new NextResponse(null, { status: 403 });

  const jar = await cookies();
  const consent = parseConsent(jar.get(CONSENT_COOKIE)?.value);
  if (!consent?.analytics) return new NextResponse(null, { status: 204 });

  const rl = rateLimit(`track:${hashIp(clientIp(req.headers))}`, 120, 60_000);
  if (!rl.ok) return new NextResponse(null, { status: 429 });

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 4000) return new NextResponse(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const parsed = trackInput.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 422 });

  const ua = req.headers.get("user-agent") ?? "";
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  const vid = jar.get("lfc_vid")?.value ?? randomUUID();
  const sid = jar.get("lfc_sid")?.value ?? randomUUID();
  const referrer = parsed.data.referrer && !parsed.data.referrer.includes(host ?? "∅") ? parsed.data.referrer : null;

  await db.insert(t.analyticsEvents).values({
    ...parsed.data,
    referrer,
    entityId: parsed.data.entityId ?? null,
    standalone: parsed.data.standalone ?? false,
    visitorId: vid,
    sessionId: sid,
    device,
  });

  const res = new NextResponse(null, { status: 204 });
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set("lfc_vid", vid, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 24 * 395 });
  res.cookies.set("lfc_sid", sid, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 30 });
  return res;
}
