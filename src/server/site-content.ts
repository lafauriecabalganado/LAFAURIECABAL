import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { mergeSiteContent, type SiteContent } from "@/lib/site-content";

const KEY = "site";

/** Contenido del sitio (una lectura por petición). */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  const row = await db.query.siteSettings.findFirst({ where: eq(t.siteSettings.key, KEY) });
  return mergeSiteContent(row?.value);
});

export async function saveSiteContent(content: SiteContent, userId: string) {
  await db
    .insert(t.siteSettings)
    .values({ key: KEY, value: content, updatedBy: userId })
    .onConflictDoUpdate({ target: t.siteSettings.key, set: { value: content, updatedBy: userId, updatedAt: new Date() } });
}
