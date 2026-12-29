import "server-only";
/** Directorio ganadero: búsqueda sobre cientos de miles de registros y paso a clientes. */
import { and, count, desc, eq, gte, isNotNull, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import { placesOf, searchQuery, searchText, type RancherStatus } from "@/lib/ranchers";
import type { rancherInput } from "@/lib/validation";

export type RancherFilter = { q?: string; department?: string; municipality?: string; min?: number; status?: RancherStatus; page?: number };
const LIMIT = 30;

export async function listRanchers(f: RancherFilter) {
  const where: SQL[] = [];
  if (f.department) where.push(sql`${t.ranchers.places} @> array[${f.municipality ? `${f.department}|${f.municipality}` : f.department}]::text[]`);
  if (f.min) where.push(gte(t.ranchers.animals, f.min));
  if (f.status) where.push(eq(t.ranchers.status, f.status));
  const words = f.q && searchQuery(f.q);
  if (words) where.push(sql`to_tsvector('simple', ${t.ranchers.search}) @@ to_tsquery('simple', ${words})`);
  const cond = where.length ? and(...where) : undefined;
  const page = Math.min(Math.max(1, Math.floor(f.page ?? 1)), 20_000);
  const [items, [{ total }]] = await Promise.all([
    db.select({
      id: t.ranchers.id, fullName: t.ranchers.fullName, phone: t.ranchers.phone, email: t.ranchers.email, department: t.ranchers.department,
      municipality: t.ranchers.municipality, vereda: t.ranchers.vereda, animals: t.ranchers.animals, status: t.ranchers.status, clientId: t.ranchers.clientId, farms: t.ranchers.farms,
    }).from(t.ranchers).where(cond).orderBy(desc(t.ranchers.animals), t.ranchers.id).limit(LIMIT).offset((page - 1) * LIMIT),
    db.select({ total: count() }).from(t.ranchers).where(cond),
  ]);
  return { items, total, page, limit: LIMIT };
}

/** Municipios con ganaderos en un departamento. */
export async function municipalitiesOf(department: string) {
  const rows = await db.selectDistinct({ name: t.ranchers.municipality }).from(t.ranchers)
    .where(and(sql`${t.ranchers.places} @> array[${department}]::text[]`, eq(t.ranchers.department, department)));
  return rows.map((r) => r.name).sort((a, b) => a.localeCompare(b, "es"));
}

export const getRancher = (id: string) => db.query.ranchers.findFirst({ where: eq(t.ranchers.id, id) });

export async function saveRancher(data: z.infer<typeof rancherInput>, id?: string) {
  const main = { department: data.department, municipality: data.municipality, vereda: data.vereda, animals: data.animals };
  const base = { ...data, docNumber: data.docNumber ?? null, email: data.email ?? null, search: searchText(data) };
  if (!id) {
    const [row] = await db.insert(t.ranchers).values({ ...base, farms: [main], places: placesOf([main]) }).returning({ id: t.ranchers.id });
    return row.id;
  }
  const prev = await getRancher(id);
  if (!prev) throw new Error("Este ganadero ya no está en el directorio.");
  // Con varias fincas, el formulario corrige la principal (la primera); el total es la suma de todas.
  const farms = [main, ...prev.farms.slice(1)];
  await db.update(t.ranchers).set({ ...base, farms, places: placesOf(farms), animals: farms.reduce((n, x) => n + x.animals, 0) }).where(eq(t.ranchers.id, id));
  return id;
}

export async function deleteRancher(id: string) {
  await db.delete(t.ranchers).where(eq(t.ranchers.id, id));
}

/** Pasa un ganadero a clientes. Si ya hay un cliente con su documento, lo enlaza en vez de repetirlo. */
export async function convertRancher(id: string, userId: string) {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(t.ranchers).where(eq(t.ranchers.id, id)).for("update");
    if (!r) throw new Error("Este ganadero ya no está en el directorio.");
    if (r.clientId) return r.clientId;
    if (r.status === "no_contactar") throw new Error("Pidió que no lo contacten.");
    let client = r.docNumber ? await tx.query.clients.findFirst({ where: and(isNotNull(t.clients.docNumber), eq(t.clients.docNumber, r.docNumber)), columns: { id: true } }) : undefined;
    if (!client) {
      const company = !!r.docNumber && /^[89]\d{8,9}$/.test(r.docNumber);
      [client] = await tx.insert(t.clients).values({
        type: company ? "empresa" : "persona",
        fullName: r.fullName,
        docType: r.docNumber ? (company ? "NIT" : "CC") : null,
        docNumber: r.docNumber,
        email: r.email,
        phone: r.phone,
        city: r.municipality,
        department: r.department,
        status: "prospecto",
        source: "otro",
        notes: [`Directorio ganadero: ${r.animals} animales${r.vereda ? `, vereda ${r.vereda}` : ""}.`, r.notes].filter(Boolean).join("\n"),
        ownerId: userId,
      }).returning({ id: t.clients.id });
    }
    await tx.update(t.ranchers).set({ clientId: client.id, status: "interesado" }).where(eq(t.ranchers.id, id));
    return client.id;
  });
}
