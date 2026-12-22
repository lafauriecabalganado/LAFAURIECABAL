import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Anonimiza la IP (HMAC con sal secreta): permite detectar abusos sin guardar datos personales. */
export function hashIp(ip?: string | null) {
  if (!ip) return null;
  const salt = process.env.ANALYTICS_SALT ?? "dev-salt";
  return createHmac("sha256", salt).update(ip).digest("hex").slice(0, 32);
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || null;
}
