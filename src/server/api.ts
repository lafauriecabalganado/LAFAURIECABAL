import "server-only";
/**
 * Utilidades de la API pública v1: autenticación por llave (Bearer), alcances (scopes),
 * límites de tasa, CORS controlado y respuestas de error uniformes (RFC 9457).
 */
import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z, ZodError, type ZodType } from "zod";
import { db, t } from "@/db";
import { clientIp, hashIp, randomToken, sha256 } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import type { ApiScope } from "@/lib/validation";
import { zodErrors } from "@/lib/validation";

export type ApiActor = { keyId: string; name: string; scopes: string[] };

const allowedOrigins = (process.env.API_CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin");
  const h: Record<string, string> = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
  };
  if (origin && allowedOrigins.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Idempotency-Key";
    h["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}

export function problem(req: Request, status: number, title: string, detail?: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json(
    { type: "about:blank", title, status, detail, ...extra },
    { status, headers: { ...corsHeaders(req), "Content-Type": "application/problem+json" } },
  );
}

export function ok(req: Request, data: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return NextResponse.json(data, { status: init.status ?? 200, headers: { ...corsHeaders(req), ...init.headers } });
}

export function options(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

/** Genera una llave nueva. Devuelve la llave en claro UNA sola vez. */
export function generateApiKey() {
  const secret = randomToken(32);
  const prefix = `lfc_${secret.slice(0, 8)}`;
  const key = `${prefix}_${secret.slice(8)}`;
  return { key, prefix, hash: sha256(key) };
}

type Handler<P> = (ctx: { req: Request; actor: ApiActor; params: P; ipHash: string | null }) => Promise<Response>;

/** Envuelve un manejador con autenticación por llave, alcance requerido y límite de tasa. */
export function withApiKey<P = Record<string, never>>(scope: ApiScope, handler: Handler<P>) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    const ip = clientIp(req.headers);
    const ipHash = hashIp(ip);
    const auth = req.headers.get("authorization") ?? "";
    const m = /^Bearer\s+(lfc_[A-Za-z0-9_-]{8}_[A-Za-z0-9_-]{20,})$/.exec(auth);
    if (!m) {
      const rl = rateLimit(`api-anon:${ipHash}`, 20, 60_000);
      if (!rl.ok) return problem(req, 429, "Demasiadas solicitudes");
      return problem(req, 401, "No autenticado", "Envíe 'Authorization: Bearer <llave>'.");
    }
    const key = await db.query.apiKeys.findFirst({
      where: and(eq(t.apiKeys.hash, sha256(m[1])), isNull(t.apiKeys.revokedAt)),
    });
    if (!key || (key.expiresAt && key.expiresAt < new Date())) {
      return problem(req, 401, "Llave inválida, revocada o vencida");
    }
    if (!key.scopes.includes(scope)) {
      return problem(req, 403, "Permiso insuficiente", `Se requiere el alcance '${scope}'.`);
    }
    const rl = rateLimit(`api:${key.id}`, 300, 60_000);
    const rlHeaders = {
      "RateLimit-Limit": String(rl.limit),
      "RateLimit-Remaining": String(rl.remaining),
      "RateLimit-Reset": String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
    };
    if (!rl.ok) return problem(req, 429, "Demasiadas solicitudes", undefined, {});
    // Registro de uso sin bloquear la respuesta.
    void db.update(t.apiKeys).set({ lastUsedAt: new Date() }).where(eq(t.apiKeys.id, key.id)).catch(() => {});
    try {
      const res = await handler({
        req,
        actor: { keyId: key.id, name: key.name, scopes: key.scopes },
        params: await ctx.params,
        ipHash,
      });
      for (const [k, v] of Object.entries(rlHeaders)) res.headers.set(k, v);
      return res;
    } catch (e) {
      if (e instanceof ZodError) return problem(req, 422, "Datos inválidos", undefined, { errors: zodErrors(e) });
      if (e instanceof SyntaxError) return problem(req, 400, "JSON inválido");
      console.error("[api]", e);
      const msg = e instanceof Error && e.message.length < 200 ? e.message : undefined;
      return problem(req, 400, "No se pudo procesar la solicitud", msg);
    }
  };
}

/**
 * Cuerpo de un PATCH: devuelve solo los campos enviados. Hace falta porque `schema.partial()` aplica los
 * valores por defecto a los ausentes y borraría fotos, DEP o estado al editar otro campo.
 */
export async function readPatch<S extends z.ZodRawShape>(req: Request, schema: z.ZodObject<S>) {
  const raw = await readJson(req, z.record(z.string(), z.unknown()));
  const parsed = schema.partial().parse(raw) as Partial<z.infer<z.ZodObject<S>>>;
  return Object.fromEntries(Object.entries(parsed).filter(([k]) => k in raw)) as typeof parsed;
}

export async function readJson<T>(req: Request, schema: ZodType<T>, maxBytes = 64_000): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw new Error("Cuerpo demasiado grande");
  if (!req.headers.get("content-type")?.includes("application/json")) throw new Error("Content-Type debe ser application/json");
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("Cuerpo demasiado grande");
  return schema.parse(JSON.parse(text));
}

export function searchParams(req: Request) {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}
