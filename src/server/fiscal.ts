import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { mergeFiscal, type Fiscal } from "@/lib/fiscal";

const KEY = "fiscal";

/** Datos del vendedor y reglas de impuestos (una lectura por petición). */
export const getFiscal = cache(async (): Promise<Fiscal> => mergeFiscal((await db.query.siteSettings.findFirst({ where: eq(t.siteSettings.key, KEY) }))?.value));

export async function saveFiscal(value: Fiscal, userId: string) {
  await db
    .insert(t.siteSettings)
    .values({ key: KEY, value, updatedBy: userId })
    .onConflictDoUpdate({ target: t.siteSettings.key, set: { value, updatedBy: userId, updatedAt: new Date() } });
}
