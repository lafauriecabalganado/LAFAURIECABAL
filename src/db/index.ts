import "server-only";
import { createDb, type Db } from "./client";

/**
 * Conexión perezosa y única por proceso: se abre en la primera consulta (nunca
 * durante la compilación) y sobrevive a recargas en caliente en desarrollo.
 */
const g = globalThis as unknown as { __lfcDb?: Db };
const getDb = () => (g.__lfcDb ??= createDb());

export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export * as t from "./schema";
