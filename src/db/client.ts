/**
 * Fábrica de conexión. Sin "server-only" para poder usarla desde scripts (migrar/sembrar).
 *  - DATABASE_URL=postgres://…  → PostgreSQL real (producción) vía postgres.js
 *  - sin DATABASE_URL          → PostgreSQL embebido (PGlite) en ./.data/pglite (desarrollo)
 */
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = ReturnType<typeof drizzlePglite<typeof schema>>;

export function isPostgresUrl(url = process.env.DATABASE_URL) {
  return !!url && /^postgres(ql)?:\/\//.test(url);
}

/**
 * Pooler de Supabase: se usa siempre el modo "transaction" (6543). El modo "session" (5432) solo admite
 * 15 clientes y en serverless se agota. El modo transaction exige `max_pipeline: 1` (ver abajo).
 */
export function supabasePoolerUrl(url?: string) {
  return url?.replace(/(@[^/]*\.pooler\.supabase\.com):5432\//, "$1:6543/");
}

export function createDb(): Db {
  const url = supabasePoolerUrl(process.env.DATABASE_URL);
  if (isPostgresUrl(url)) {
    const client = postgres(url!, {
      // En Vercel cada función abre pocas conexiones: el pooler de Supabase reparte el resto.
      max: process.env.VERCEL ? 3 : 10,
      // Sin pipelining: en modo transaction las consultas encadenadas en una conexión se cuelgan.
      max_pipeline: 1,
      idle_timeout: 20,
      prepare: false,
      // SSL siempre fuera de la máquina local (también al migrar durante la compilación en Vercel).
      ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url!) ? undefined : "require",
    });
    // Ambos drivers exponen la misma API de consultas de Drizzle (pg-core).
    return drizzlePg(client, { schema, casing: "snake_case" }) as unknown as Db;
  }
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PGLITE_IN_PRODUCTION) {
    throw new Error("DATABASE_URL es obligatorio en producción (PostgreSQL).");
  }
  const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  return drizzlePglite(client, { schema, casing: "snake_case" });
}
