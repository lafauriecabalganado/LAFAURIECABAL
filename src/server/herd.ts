import "server-only";
/** Sanidad y pesajes de los animales. La autorización se valida antes de llamar aquí. */
import { and, asc, count, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import { todayBogota } from "@/lib/format";
import type { EventKind } from "@/lib/herd";
import type { eventInput, eventsInput } from "@/lib/ranch-validation";
import { rows } from "./analytics";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const like = (q: string) => `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;

export type EventFilters = { q?: string; kind?: EventKind; view?: "retiro" | "pendientes"; page?: number };
const LIMIT = 40;

export async function listEvents(f: EventFilters) {
  const where: SQL[] = [];
  if (f.kind) where.push(eq(t.animalEvents.kind, f.kind));
  if (f.view === "retiro") where.push(sql`${t.animalEvents.withdrawalUntil} >= ${todayBogota()}`);
  if (f.view === "pendientes") where.push(eq(t.animalEvents.result, "pendiente"));
  if (f.q) { const q = like(f.q); where.push(sql`(${t.animals.name} ilike ${q} or ${t.animals.registration} ilike ${q} or ${t.animals.traceId} ilike ${q} or ${t.animalEvents.detail} ilike ${q})`); }
  const cond = where.length ? and(...where) : undefined;
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), 100_000);
  const [items, [{ total }]] = await Promise.all([
    db.select({ event: t.animalEvents, animal: { id: t.animals.id, name: t.animals.name, registration: t.animals.registration } })
      .from(t.animalEvents).innerJoin(t.animals, eq(t.animals.id, t.animalEvents.animalId)).where(cond)
      .orderBy(desc(t.animalEvents.date), desc(t.animalEvents.createdAt), asc(t.animals.name)).limit(LIMIT).offset((page - 1) * LIMIT),
    db.select({ total: count() }).from(t.animalEvents).innerJoin(t.animals, eq(t.animals.id, t.animalEvents.animalId)).where(cond),
  ]);
  return { items, total: Number(total), page, limit: LIMIT };
}

export async function herdSummary() {
  const today = todayBogota();
  const [r] = await rows<{ total: number; month: number; withdrawal: number; pending: number }>(sql`
    select count(*)::int as total,
      (count(*) filter (where date >= ${`${today.slice(0, 7)}-01`}))::int as month,
      (count(distinct animal_id) filter (where withdrawal_until >= ${today}))::int as withdrawal,
      (count(*) filter (where result = 'pendiente'))::int as pending
    from animal_events`);
  return r;
}

export const animalEvents = (animalId: string) =>
  db.select().from(t.animalEvents).where(eq(t.animalEvents.animalId, animalId)).orderBy(desc(t.animalEvents.date), desc(t.animalEvents.createdAt)).limit(200);

/** Animales vivos de la ganadería, para elegir a quién se le anota. */
export const herdAnimals = (include?: string) =>
  db.select({ id: t.animals.id, name: t.animals.name, code: sql<string | null>`coalesce(${t.animals.registration}, ${t.animals.traceId})`, breed: t.breeds.name, sex: t.animals.sex })
    .from(t.animals).innerJoin(t.breeds, eq(t.breeds.id, t.animals.breedId))
    .where(and(eq(t.animals.productType, "ejemplar"), include ? sql`(${t.animals.status} <> 'vendido' or ${t.animals.id} = ${include})` : sql`${t.animals.status} <> 'vendido'`))
    .orderBy(asc(t.animals.name));
export type HerdAnimal = Awaited<ReturnType<typeof herdAnimals>>[number];

/** El peso de la ficha es siempre el del último pesaje. */
async function syncWeight(tx: Tx, ids: string[]) {
  for (const id of new Set(ids)) {
    const [last] = await tx.select({ kg: t.animalEvents.weightKg }).from(t.animalEvents).where(and(eq(t.animalEvents.animalId, id), eq(t.animalEvents.kind, "peso"))).orderBy(desc(t.animalEvents.date), desc(t.animalEvents.createdAt)).limit(1);
    if (last?.kg) await tx.update(t.animals).set({ weightKg: last.kg }).where(eq(t.animals.id, id));
  }
}

export async function addEvents({ animals, ...data }: z.infer<typeof eventsInput>, userId: string) {
  // Un animal repetido en la lista se anota una sola vez.
  const list = [...new Map(animals.map((a) => [a.id, a])).values()];
  await db.transaction(async (tx) => {
    const found = await tx.select({ id: t.animals.id }).from(t.animals).where(and(inArray(t.animals.id, list.map((a) => a.id)), eq(t.animals.productType, "ejemplar")));
    if (found.length !== list.length) throw new Error("Alguno de esos animales ya no existe. Actualice la página.");
    await tx.insert(t.animalEvents).values(list.map((a) => ({ ...data, animalId: a.id, weightKg: data.kind === "peso" ? String(a.weightKg) : null, createdBy: userId })));
    // Si esto era lo que tocaba, la próxima vez que estaba programada queda hecha.
    if (data.kind !== "peso" && data.detail)
      await tx.update(t.animalEvents).set({ nextDoneAt: new Date() }).where(and(
        inArray(t.animalEvents.animalId, list.map((a) => a.id)), eq(t.animalEvents.kind, data.kind), sql`lower(${t.animalEvents.detail}) = ${data.detail.toLowerCase()}`,
        isNull(t.animalEvents.nextDoneAt), sql`${t.animalEvents.nextDate} is not null`, sql`${t.animalEvents.date} < ${data.date}`));
    if (data.kind === "peso") await syncWeight(tx, list.map((a) => a.id));
  });
  return list.length;
}

export async function updateEvent(id: string, { weightKg, ...data }: z.infer<typeof eventInput>) {
  await db.transaction(async (tx) => {
    const [prev] = await tx.select().from(t.animalEvents).where(eq(t.animalEvents.id, id)).for("update");
    if (!prev) throw new Error("Esta anotación ya no existe.");
    // Con fecha nueva, el aviso vuelve a quedar pendiente.
    await tx.update(t.animalEvents).set({ ...data, weightKg: weightKg == null ? null : String(weightKg), nextDoneAt: data.nextDate === prev.nextDate ? prev.nextDoneAt : null }).where(eq(t.animalEvents.id, id));
    if (prev.kind === "peso" || data.kind === "peso") await syncWeight(tx, [prev.animalId]);
  });
}

export async function deleteEvent(id: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.delete(t.animalEvents).where(eq(t.animalEvents.id, id)).returning();
    if (row?.kind === "peso") await syncWeight(tx, [row.animalId]);
  });
}

/** Da por hecho un aviso. En la agenda, los animales con el mismo aviso van en una sola línea: se marcan todos. */
export async function setEventsDone(id: string) {
  const [e] = await db.select().from(t.animalEvents).where(eq(t.animalEvents.id, id));
  if (!e?.nextDate) throw new Error("Este aviso ya no existe.");
  await db.update(t.animalEvents).set({ nextDoneAt: new Date() }).where(and(eq(t.animalEvents.kind, e.kind), eq(t.animalEvents.nextDate, e.nextDate), sql`${t.animalEvents.detail} is not distinct from ${e.detail}`, isNull(t.animalEvents.nextDoneAt)));
}
