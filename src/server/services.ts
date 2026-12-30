import "server-only";
/**
 * Capa de servicios: única puerta a la base de datos para el CRM (Server Actions),
 * la API pública v1 y las páginas. La autorización se valida ANTES de llamar aquí.
 */
import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import { rows } from "./analytics";
import { clientStageKeys, type Board, type BoardCard, type ClientStage } from "@/lib/client-stages";
import { slugify, todayBogota } from "@/lib/format";
import type { Registry } from "@/lib/registry";
import { serviceOptions } from "@/lib/offer";
import type { AnimalInput, ClientInput } from "@/lib/validation";
import type { z } from "zod";
import type { breedInput, interactionEdit, inquiryInput, manualInquiryInput } from "@/lib/validation";

const like = (q: string) => `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;

async function uniqueSlug(table: typeof t.animals | typeof t.breeds, base: string, excludeId?: string) {
  const root = slugify(base) || "item";
  let slug = root;
  for (let i = 2; i < 500; i++) {
    const rows = await db.select({ id: table.id }).from(table).where(eq(table.slug, slug)).limit(1);
    if (!rows.length || rows[0].id === excludeId) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

/* ──────────────────────────────── Razas ──────────────────────────────── */

export async function listBreeds() {
  const rows = await db
    .select({
      breed: t.breeds,
      total: count(t.animals.id),
      available: sql<number>`count(${t.animals.id}) filter (where ${t.animals.status} = 'disponible' and ${t.animals.published})`.mapWith(Number),
    })
    .from(t.breeds)
    .leftJoin(t.animals, eq(t.animals.breedId, t.breeds.id))
    .groupBy(t.breeds.id)
    .orderBy(asc(t.breeds.sortOrder), asc(t.breeds.name));
  return rows.map((r) => ({ ...r.breed, total: Number(r.total), available: r.available }));
}

export async function getBreedBySlug(slug: string) {
  return db.query.breeds.findFirst({ where: eq(t.breeds.slug, slug) });
}

export async function getBreed(id: string) {
  return db.query.breeds.findFirst({ where: eq(t.breeds.id, id) });
}

export async function saveBreed(data: z.infer<typeof breedInput>, id?: string) {
  const slug = await uniqueSlug(t.breeds, data.slug || data.name, id);
  const values = { ...data, slug, imageUrl: data.imageUrl ?? null };
  if (id) {
    const [row] = await db.update(t.breeds).set(values).where(eq(t.breeds.id, id)).returning();
    return row;
  }
  const [row] = await db.insert(t.breeds).values(values).returning();
  return row;
}

/** Bovinos de cada raza (o de una), con si tienen ventas: se usa al borrar razas. */
export async function breedRecords(breedId?: string) {
  const rows = await db
    .select({ id: t.animals.id, name: t.animals.name, breedId: t.animals.breedId, sold: sql<boolean>`exists (select 1 from sale_items s where s.animal_id = "animals"."id")` })
    .from(t.animals)
    .where(breedId ? eq(t.animals.breedId, breedId) : undefined)
    .orderBy(asc(t.animals.name));
  return Map.groupBy(rows, (r) => r.breedId);
}

/** `total` es cuántos registros vio la persona al confirmar: si cambió, no se borra nada. */
export async function deleteBreed(id: string, records?: { total: number; moveTo?: string }) {
  await db.transaction(async (tx) => {
    const [breed] = await tx.select({ id: t.breeds.id }).from(t.breeds).where(eq(t.breeds.id, id)).for("update");
    if (!breed) throw new Error("Esta raza ya no existe.");
    const inBreed = eq(t.animals.breedId, id);
    const [{ n }] = await tx.select({ n: count() }).from(t.animals).where(inBreed);
    if (n > 0) {
      if (records?.total !== n) throw new Error("Los registros de esta raza cambiaron. Recargue la página y revise de nuevo.");
      if (records.moveTo) {
        if (records.moveTo === id) throw new Error("Elija una raza distinta.");
        const [target] = await tx.select({ id: t.breeds.id }).from(t.breeds).where(eq(t.breeds.id, records.moveTo));
        if (!target) throw new Error("Esa raza ya no existe. Elija otra.");
        await tx.update(t.animals).set({ breedId: target.id }).where(inBreed);
      } else {
        const [{ sold }] = await tx.select({ sold: count() }).from(t.saleItems).innerJoin(t.animals, eq(t.animals.id, t.saleItems.animalId)).where(inBreed);
        if (sold > 0) throw new Error("Hay registros con ventas y no se pueden borrar. Páselos a otra raza.");
        await tx.delete(t.animals).where(inBreed);
      }
    }
    await tx.delete(t.breeds).where(eq(t.breeds.id, id));
  });
}

/* ──────────────────────────────── Bovinos ──────────────────────────────── */

export type AnimalFilters = {
  q?: string;
  breed?: string; // slug o id
  sex?: "macho" | "hembra";
  productType?: string;
  category?: string;
  aptitude?: string;
  status?: string;
  publishedOnly?: boolean;
  featured?: boolean;
  page?: number;
  limit?: number;
  sort?: "recientes" | "precio_asc" | "precio_desc" | "nombre";
};

export async function listAnimals(f: AnimalFilters = {}) {
  const where: SQL[] = [];
  if (f.publishedOnly) where.push(eq(t.animals.published, true));
  if (f.featured) where.push(eq(t.animals.featured, true));
  if (f.sex) where.push(eq(t.animals.sex, f.sex));
  if (f.productType) where.push(sql`${t.animals.productType} = ${f.productType}`);
  if (f.category) where.push(sql`${t.animals.category} = ${f.category}`);
  if (f.aptitude) where.push(sql`${t.breeds.aptitude} = ${f.aptitude}`);
  if (f.status) where.push(sql`${t.animals.status} = ${f.status}`);
  if (f.breed) {
    where.push(
      /^[0-9a-f-]{36}$/.test(f.breed) ? eq(t.animals.breedId, f.breed) : eq(t.breeds.slug, f.breed),
    );
  }
  if (f.q) {
    const q = like(f.q);
    where.push(
      or(
        ilike(t.animals.name, q),
        ilike(t.animals.registration, q),
        ilike(t.animals.traceId, q),
        ilike(t.animals.eid, f.q.replace(/\D/g, "").length >= 6 ? like(f.q.replace(/\D/g, "")) : q),
        sql`${t.animals.asocebu}->>'number' ilike ${q}`,
        ilike(t.animals.sireName, q),
        ilike(t.animals.damName, q),
        ilike(t.breeds.name, q),
      )!,
    );
  }
  const limit = f.limit ?? 24;
  const page = f.page ?? 1;
  const order =
    f.sort === "precio_asc"
      ? [sql`${t.animals.priceCop} asc nulls last`]
      : f.sort === "precio_desc"
        ? [sql`${t.animals.priceCop} desc nulls last`]
        : f.sort === "nombre"
          ? [asc(t.animals.name)]
          : [desc(t.animals.featured), desc(t.animals.createdAt)];

  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ animal: t.animals, breed: { name: t.breeds.name, slug: t.breeds.slug, accent: t.breeds.accent, imageUrl: t.breeds.imageUrl } })
      .from(t.animals)
      .innerJoin(t.breeds, eq(t.breeds.id, t.animals.breedId))
      .where(cond)
      .orderBy(...order)
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({ total: count() })
      .from(t.animals)
      .innerJoin(t.breeds, eq(t.breeds.id, t.animals.breedId))
      .where(cond),
  ]);
  return {
    items: rows.map((r) => ({ ...r.animal, breed: r.breed })),
    total: Number(total),
    page,
    limit,
    pages: Math.max(1, Math.ceil(Number(total) / limit)),
  };
}

/** Donadoras publicadas por raza (para el catálogo guiado). */
export async function donorCounts(): Promise<Record<string, number>> {
  const rows = await db
    .select({ breedId: t.animals.breedId, n: count() })
    .from(t.animals)
    .where(and(eq(t.animals.published, true), eq(t.animals.category, "donadora"), eq(t.animals.productType, "ejemplar")))
    .groupBy(t.animals.breedId);
  return Object.fromEntries(rows.map((r) => [r.breedId, Number(r.n)]));
}

export type AnimalWithBreed = Awaited<ReturnType<typeof listAnimals>>["items"][number];

export async function getAnimal(idOrSlug: string, opts: { publishedOnly?: boolean } = {}) {
  const isId = /^[0-9a-f-]{36}$/.test(idOrSlug);
  const row = await db.query.animals.findFirst({
    where: and(
      isId ? eq(t.animals.id, idOrSlug) : eq(t.animals.slug, idOrSlug),
      opts.publishedOnly ? eq(t.animals.published, true) : undefined,
    ),
    with: { breed: true },
  });
  return row ?? null;
}

/** Criador, propietario y marca del último bovino registrado, para no volver a escribirlos. */
export async function registryDefaults(): Promise<Registry> {
  const [row] = await db
    .select({ r: t.animals.asocebu })
    .from(t.animals)
    .where(sql`${t.animals.asocebu}->>'breeder' is not null`)
    .orderBy(desc(t.animals.createdAt))
    .limit(1);
  if (!row) return {};
  const { breeder, owner, brandImage, brandPlace, numberPlace } = row.r;
  return { breeder, owner, brandImage, brandPlace, numberPlace };
}

export async function saveAnimal(data: AnimalInput, userId: string | null, id?: string) {
  const slug = await uniqueSlug(t.animals, data.slug || `${data.name} ${data.registration ?? ""}`, id);
  const values = {
    ...data,
    slug,
    weightKg: data.weightKg == null ? null : String(data.weightKg),
  };
  if (id) {
    const [row] = await db.update(t.animals).set(values).where(eq(t.animals.id, id)).returning();
    return row;
  }
  const [row] = await db.insert(t.animals).values({ ...values, createdBy: userId }).returning();
  return row;
}

export async function deleteAnimal(id: string) {
  const [{ n }] = await db.select({ n: count() }).from(t.saleItems).where(eq(t.saleItems.animalId, id));
  if (n > 0) {
    // Con ventas asociadas no se borra (trazabilidad): se despublica.
    await db.update(t.animals).set({ published: false, status: "no_disponible" }).where(eq(t.animals.id, id));
    return { archived: true };
  }
  await db.delete(t.animals).where(eq(t.animals.id, id));
  return { archived: false };
}

/* ──────────────────────────────── Clientes ──────────────────────────────── */

export async function listClients(f: { q?: string; status?: string; page?: number; limit?: number } = {}) {
  const where: SQL[] = [];
  if (f.status) where.push(sql`${t.clients.status} = ${f.status}`);
  if (f.q) {
    const q = like(f.q);
    where.push(
      or(
        ilike(t.clients.fullName, q),
        ilike(t.clients.email, q),
        ilike(t.clients.docNumber, q),
        ilike(t.clients.farmName, q),
        ilike(t.clients.city, q),
        ilike(t.clients.phone, q),
      )!,
    );
  }
  const limit = f.limit ?? 30;
  const page = f.page ?? 1;
  const cond = where.length ? and(...where) : undefined;
  const totalSpent = sql<number>`coalesce(sum(${t.sales.subtotalCop}) filter (where ${t.sales.status} in ('pagada','entregada')), 0)`.mapWith(Number);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ client: t.clients, purchases: count(t.sales.id), totalSpent })
      .from(t.clients)
      .leftJoin(t.sales, eq(t.sales.clientId, t.clients.id))
      .where(cond)
      .groupBy(t.clients.id)
      .orderBy(desc(t.clients.updatedAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(t.clients).where(cond),
  ]);
  return {
    items: rows.map((r) => ({ ...r.client, purchases: Number(r.purchases), totalSpent: r.totalSpent })),
    total: Number(total),
    page,
    limit,
    pages: Math.max(1, Math.ceil(Number(total) / limit)),
  };
}

/** Clientes por etapa para el tablero: los más recientes de cada columna y cuántos hay en total. */
export async function clientBoard(q?: string, perStage = 40): Promise<Board> {
  const term = q && like(q);
  const found = await rows<BoardCard & { total: number }>(sql`
    with ranked as (
      select c.*, row_number() over (partition by c.status order by c.updated_at desc) as n, count(*) over (partition by c.status)::int as total
      from clients c
      ${term ? sql`where c.full_name ilike ${term} or c.email ilike ${term} or c.doc_number ilike ${term} or c.farm_name ilike ${term} or c.city ilike ${term} or c.phone ilike ${term}` : sql``}
    )
    select r.id, r.full_name as name, r.status::text as stage, r.farm_name as farm, coalesce(r.city, r.department) as place, r.phone, r.total,
      coalesce(s.n, 0)::int as purchases, coalesce(s.spent, 0)::float8 as spent, i.due::text as "followUp", coalesce(o.n, 0)::int as quotes
    from ranked r
    left join lateral (select count(*) as n, sum(subtotal_cop) as spent from sales where client_id = r.id and status in ('pagada', 'entregada')) s on true
    left join lateral (select min(next_follow_up) as due from interactions where client_id = r.id and follow_up_done_at is null) i on true
    left join lateral (select count(*) as n from sales where client_id = r.id and status = 'cotizada' and (valid_until is null or valid_until >= ${todayBogota()})) o on true
    where r.n <= ${perStage}
    order by r.n`);
  const totals = Object.fromEntries(clientStageKeys.map((k) => [k, found.find((c) => c.stage === k)?.total ?? 0])) as Board["totals"];
  const cards = found.map(({ id, name, stage, farm, place, phone, purchases, spent, followUp, quotes }) => ({ id, name, stage, farm, place, phone, purchases, spent, followUp, quotes }));
  return { cards, totals };
}

export async function getClient(id: string) {
  return db.query.clients.findFirst({
    where: eq(t.clients.id, id),
    with: {
      sales: {
        with: { items: { with: { animal: { columns: { id: true, name: true, slug: true, registration: true } } }, orderBy: asc(t.saleItems.position) }, commission: true, agent: { columns: { id: true, fullName: true } } },
        orderBy: desc(t.sales.saleDate),
      },
      agent: { columns: { id: true, fullName: true, code: true } },
      interactions: { with: { user: { columns: { name: true } } }, orderBy: desc(t.interactions.createdAt) },
    },
  });
}

export async function saveClient(data: ClientInput, userId: string | null, id?: string) {
  const values = {
    ...data,
    docType: data.docType ?? null,
    email: data.email ?? null,
    dataConsentAt: data.dataConsent ? new Date() : null,
  };
  if (id) {
    return db.transaction(async (tx) => {
      const [prev] = await tx.select({ status: t.clients.status, dataConsent: t.clients.dataConsent, dataConsentAt: t.clients.dataConsentAt }).from(t.clients).where(eq(t.clients.id, id)).for("update");
      if (prev?.dataConsent && data.dataConsent) values.dataConsentAt = prev.dataConsentAt;
      const [row] = await tx.update(t.clients).set(values).where(eq(t.clients.id, id)).returning();
      if (prev && row.status !== prev.status) {
        await tx.insert(t.interactions).values({ clientId: id, type: "nota", summary: "Se cambió al editar sus datos.", fromStage: prev.status, toStage: row.status, userId });
      }
      return row;
    });
  }
  const [row] = await db.insert(t.clients).values({ ...values, ownerId: userId }).returning();
  return row;
}

export async function deleteClient(id: string) {
  const [{ n }] = await db.select({ n: count() }).from(t.sales).where(eq(t.sales.clientId, id));
  if (n > 0) throw new Error("El cliente tiene ventas registradas: páselo a Inactivo.");
  await db.delete(t.clients).where(eq(t.clients.id, id));
}

/** Anota una actividad y, si trae etapa, pasa al cliente a ella: las dos cosas o ninguna. */
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function addInteraction(tx: Tx, { stage, ...data }: typeof t.interactions.$inferInsert & { stage?: ClientStage }) {
  const [client] = await tx.select({ status: t.clients.status }).from(t.clients).where(eq(t.clients.id, data.clientId)).for("update");
  if (!client) throw new Error("Este cliente ya no existe.");
  const moved = stage && stage !== client.status ? { fromStage: client.status, toStage: stage } : {};
  const [row] = await tx.insert(t.interactions).values({ ...data, ...moved }).returning();
  await tx.update(t.clients).set({ updatedAt: new Date(), ...(stage && { status: stage }) }).where(eq(t.clients.id, data.clientId));
  return row;
}

export async function updateInteraction(id: string, data: z.infer<typeof interactionEdit>) {
  const prev = await db.query.interactions.findFirst({ where: eq(t.interactions.id, id), columns: { nextFollowUp: true, followUpDoneAt: true } });
  if (!prev) throw new Error("Esta actividad ya no existe.");
  // Con fecha nueva, la tarea vuelve a quedar pendiente.
  const followUpDoneAt = data.nextFollowUp === prev.nextFollowUp ? prev.followUpDoneAt : null;
  const [row] = await db.update(t.interactions).set({ ...data, nextStep: data.nextStep ?? null, followUpDoneAt }).where(eq(t.interactions.id, id)).returning();
  return row;
}

export async function setTaskDone(id: string, done: boolean) {
  const [row] = await db.update(t.interactions).set({ followUpDoneAt: done ? new Date() : null }).where(and(eq(t.interactions.id, id), isNotNull(t.interactions.nextFollowUp))).returning({ clientId: t.interactions.clientId });
  if (!row) throw new Error("Esta tarea ya no existe.");
  return row;
}

const openTask = and(isNotNull(t.interactions.nextFollowUp), isNull(t.interactions.followUpDoneAt));
/** Tareas pendientes de todos los clientes, de la más atrasada a la más lejana. */
export async function listTasks(q?: string) {
  return db
    .select({ id: t.interactions.id, type: t.interactions.type, summary: t.interactions.summary, nextStep: t.interactions.nextStep, nextFollowUp: t.interactions.nextFollowUp, clientId: t.clients.id, client: t.clients.fullName, phone: t.clients.phone })
    .from(t.interactions)
    .innerJoin(t.clients, eq(t.clients.id, t.interactions.clientId))
    .where(and(openTask, q ? or(ilike(t.clients.fullName, like(q)), ilike(t.clients.farmName, like(q)), ilike(t.interactions.summary, like(q)), ilike(t.interactions.nextStep, like(q))) : undefined))
    .orderBy(asc(t.interactions.nextFollowUp), asc(t.interactions.createdAt))
    .limit(300);
}
export async function countDueTasks(today: string) {
  const [{ n }] = await db.select({ n: count() }).from(t.interactions).where(and(openTask, lte(t.interactions.nextFollowUp, today)));
  return Number(n);
}

/** Lo que está enlazado al cliente en otras partes del CRM. */
export async function clientLinks(id: string) {
  const [inquiries, ranchers] = await Promise.all([
    db.select({ id: t.inquiries.id, message: t.inquiries.message, createdAt: t.inquiries.createdAt }).from(t.inquiries).where(eq(t.inquiries.clientId, id)).orderBy(desc(t.inquiries.createdAt)).limit(5),
    db.select({ id: t.ranchers.id, municipality: t.ranchers.municipality, department: t.ranchers.department, animals: t.ranchers.animals }).from(t.ranchers).where(eq(t.ranchers.clientId, id)).limit(3),
  ]);
  return { inquiries, ranchers };
}

export const deleteInteraction = (id: string) => db.delete(t.interactions).where(eq(t.interactions.id, id));

/* ──────────────────────────────── Consultas web ──────────────────────────────── */

type InquiryExtra = Pick<typeof t.inquiries.$inferInsert, "kind" | "details">;
export async function createInquiry(data: z.infer<typeof inquiryInput>, agentId: string | null = null, extra: InquiryExtra = {}) {
  const { website: _hp, ...rest } = data;
  void _hp;
  const [row] = await db
    .insert(t.inquiries)
    .values({ ...rest, ...extra, animalId: rest.animalId ?? null, agentId })
    .returning();
  return row;
}

export async function listInquiries(status?: string, kind?: string) {
  return db.query.inquiries.findMany({
    where: and(status ? sql`${t.inquiries.status} = ${status}` : undefined, kind ? sql`${t.inquiries.kind} = ${kind}` : undefined),
    with: { animal: { columns: { name: true, slug: true } }, agent: { columns: { id: true, fullName: true } } },
    orderBy: desc(t.inquiries.createdAt),
    limit: 200,
  });
}

export const getInquiry = (id: string) => db.query.inquiries.findFirst({ where: eq(t.inquiries.id, id) });

/** Consulta anotada o corregida a mano desde el CRM. Lo que llegó del sitio (donadora, animal, comisionista) se conserva. */
export async function saveInquiry(data: z.infer<typeof manualInquiryInput>, id?: string) {
  const values = { ...data, service: data.service ?? null };
  if (!id) return (await db.insert(t.inquiries).values(values).returning())[0];
  const prev = await getInquiry(id);
  if (!prev) throw new Error("Esta consulta ya no existe.");
  // «Convertida» solo se pone al pasarla a cliente, y no se pierde al corregir datos.
  const [row] = await db.update(t.inquiries).set({ ...values, status: prev.status === "convertida" ? "convertida" : data.status }).where(eq(t.inquiries.id, id)).returning();
  return row;
}

export const deleteInquiry = (id: string) => db.delete(t.inquiries).where(eq(t.inquiries.id, id));

/** Convierte una consulta web en cliente (prospecto) del CRM, sin duplicar por correo. */
export async function convertInquiry(id: string, userId: string) {
  return db.transaction(async (tx) => {
    const inq = await tx.query.inquiries.findFirst({ where: eq(t.inquiries.id, id) });
    if (!inq) throw new Error("Consulta no encontrada.");
    let client = inq.email ? await tx.query.clients.findFirst({ where: eq(t.clients.email, inq.email) }) : undefined;
    if (!client) {
      [client] = await tx
        .insert(t.clients)
        .values({
          fullName: inq.name,
          email: inq.email,
          phone: inq.phone,
          city: inq.city,
          country: inq.country ?? undefined,
          farmName: inq.company,
          source: inq.agentId ? "referido" : "web",
          status: "prospecto",
          agentId: inq.agentId,
          dataConsent: inq.dataConsent,
          dataConsentAt: inq.dataConsent ? inq.createdAt : null,
          ownerId: userId,
        })
        .returning();
    } else if (inq.agentId && !client.agentId) {
      [client] = await tx.update(t.clients).set({ agentId: inq.agentId }).where(eq(t.clients.id, client.id)).returning();
    }
    await tx.insert(t.interactions).values({
      clientId: client.id,
      type: "nota",
      summary: [inq.details ? `Ofrece su donadora ${inq.details.animalName} (${inq.details.breedName})` : "Consulta web", inq.service && serviceOptions[inq.service], inq.message].filter(Boolean).join(" · "),
      userId,
    });
    await tx.update(t.inquiries).set({ status: "convertida", clientId: client.id }).where(eq(t.inquiries.id, id));
    return client;
  });
}

/* ──────────────────────────────── Tablero y analítica ──────────────────────────────── */

export async function analyticsSummary(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const ev = t.analyticsEvents;
  const [totals, topPages, topAnimals, topBreeds, devices, daily, sources] = await Promise.all([
    db
      .select({
        views: sql<number>`count(*) filter (where ${ev.type} = 'page_view')`.mapWith(Number),
        visitors: sql<number>`count(distinct ${ev.visitorId})`.mapWith(Number),
        sessions: sql<number>`count(distinct ${ev.sessionId})`.mapWith(Number),
        installs: sql<number>`count(*) filter (where ${ev.type} = 'install')`.mapWith(Number),
        pwaSessions: sql<number>`count(distinct ${ev.sessionId}) filter (where ${ev.standalone})`.mapWith(Number),
        avgDuration: sql<number>`coalesce(avg(${ev.durationMs}) filter (where ${ev.type} = 'page_leave'), 0)`.mapWith(Number),
      })
      .from(ev)
      .where(gte(ev.createdAt, since)),
    db
      .select({ path: ev.path, views: count() })
      .from(ev)
      .where(and(eq(ev.type, "page_view"), gte(ev.createdAt, since)))
      .groupBy(ev.path)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ id: t.animals.id, name: t.animals.name, slug: t.animals.slug, views: count() })
      .from(ev)
      .innerJoin(t.animals, sql`${t.animals.id}::text = ${ev.entityId}`)
      .where(and(eq(ev.type, "animal_view"), gte(ev.createdAt, since)))
      .groupBy(t.animals.id)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ name: t.breeds.name, slug: t.breeds.slug, views: count() })
      .from(ev)
      .innerJoin(t.breeds, sql`${t.breeds.id}::text = ${ev.entityId}`)
      .where(and(eq(ev.type, "breed_view"), gte(ev.createdAt, since)))
      .groupBy(t.breeds.id)
      .orderBy(desc(count()))
      .limit(10),
    db
      .select({ device: ev.device, n: sql<number>`count(distinct ${ev.sessionId})`.mapWith(Number) })
      .from(ev)
      .where(gte(ev.createdAt, since))
      .groupBy(ev.device),
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${ev.createdAt} at time zone 'America/Bogota'), 'YYYY-MM-DD')`,
        views: count(),
      })
      .from(ev)
      .where(and(eq(ev.type, "page_view"), gte(ev.createdAt, since)))
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db
      .select({ source: sql<string>`coalesce(${ev.utmSource}, nullif(split_part(split_part(${ev.referrer}, '://', 2), '/', 1), ''), 'directo')`, n: count() })
      .from(ev)
      .where(and(eq(ev.type, "page_view"), gte(ev.createdAt, since)))
      .groupBy(sql`1`)
      .orderBy(desc(count()))
      .limit(8),
  ]);
  return {
    days,
    totals: totals[0],
    topPages: topPages.map((r) => ({ ...r, views: Number(r.views) })),
    topAnimals: topAnimals.map((r) => ({ ...r, views: Number(r.views) })),
    topBreeds: topBreeds.map((r) => ({ ...r, views: Number(r.views) })),
    devices,
    daily: daily.map((r) => ({ ...r, views: Number(r.views) })),
    sources: sources.map((r) => ({ ...r, n: Number(r.n) })),
  };
}

/* ─────────────────────────── Dispositivos y lecturas ─────────────────────────── */

/** Busca un bovino por cualquier identificador leído: chip, ICA/SINIGAN, registro o código de la ficha. */
export async function findAnimalByCode(code: string) {
  const v = code.trim();
  if (!v) return null;
  const digits = v.replace(/\D/g, "");
  const conds: SQL[] = [eq(t.animals.traceId, v), eq(t.animals.registration, v), eq(t.animals.slug, v.toLowerCase())];
  if (digits.length === 15) conds.push(eq(t.animals.eid, digits));
  if (/^[0-9a-f-]{36}$/i.test(v)) conds.push(eq(t.animals.id, v));
  // Códigos QR del propio sitio: …/catalogo/<slug>
  const m = /\/catalogo\/([\w-]+)/.exec(v);
  if (m) conds.push(eq(t.animals.slug, m[1]));
  const [row] = await db
    .select({ id: t.animals.id, name: t.animals.name, slug: t.animals.slug, eid: t.animals.eid, status: t.animals.status, photos: t.animals.photos, breed: t.breeds.name })
    .from(t.animals)
    .innerJoin(t.breeds, eq(t.animals.breedId, t.breeds.id))
    .where(or(...conds))
    .limit(1);
  return row ?? null;
}

export async function recordReading(r: { value: string; raw?: string | null; kind: string; deviceId?: string | null; userId?: string | null; source?: string }) {
  const animal = await findAnimalByCode(r.value);
  const [row] = await db
    .insert(t.deviceReadings)
    .values({ value: r.value, raw: r.raw ?? null, kind: r.kind, deviceId: r.deviceId ?? null, userId: r.userId ?? null, animalId: animal?.id ?? null, source: r.source ?? "app" })
    .returning();
  if (r.deviceId) await db.update(t.devices).set({ lastSeenAt: new Date() }).where(eq(t.devices.id, r.deviceId));
  return { reading: row, animal };
}

export async function listReadings(limit = 50) {
  return db
    .select({ id: t.deviceReadings.id, kind: t.deviceReadings.kind, value: t.deviceReadings.value, source: t.deviceReadings.source, createdAt: t.deviceReadings.createdAt, device: t.devices.name, animalName: t.animals.name, animalId: t.animals.id })
    .from(t.deviceReadings)
    .leftJoin(t.devices, eq(t.deviceReadings.deviceId, t.devices.id))
    .leftJoin(t.animals, eq(t.deviceReadings.animalId, t.animals.id))
    .orderBy(desc(t.deviceReadings.createdAt))
    .limit(limit);
}
