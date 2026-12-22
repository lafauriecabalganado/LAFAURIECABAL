import "server-only";

/**
 * Limitador de tasa (ventana deslizante aproximada) en memoria.
 * En despliegues con varias instancias, sustituya el almacén por Redis/Upstash
 * manteniendo la misma interfaz.
 */
type Bucket = { count: number; resetAt: number };
const g = globalThis as unknown as { __lfcRate?: Map<string, Bucket> };
const store = (g.__lfcRate ??= new Map());

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = store.get(key);
  if (!b || b.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    if (store.size > 50_000) for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
    return { ok: true, remaining: limit - 1, resetAt: now + windowMs, limit };
  }
  b.count++;
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count), resetAt: b.resetAt, limit };
}
