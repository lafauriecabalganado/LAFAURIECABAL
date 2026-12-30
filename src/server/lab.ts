import "server-only";
/** Trabajos de laboratorio y transferencias. La autorización se valida antes de llamar aquí. */
import { and, asc, count, desc, eq, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import { rate, type JobKind, type JobStatus } from "@/lib/lab";
import type { jobInput, transferInput } from "@/lib/ranch-validation";
import { rows } from "./analytics";

const like = (q: string) => `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
const LIMIT = 30;
export type JobFilters = { q?: string; status?: JobStatus; kind?: JobKind; page?: number };

const transferCount = sql<number>`(select count(*) from lab_transfers x where x.job_id = ${t.labJobs.id})::int`;
const pregnantCount = sql<number>`(select count(*) from lab_transfers x where x.job_id = ${t.labJobs.id} and x.result = 'prenada')::int`;

export async function listJobs(f: JobFilters) {
  const where: SQL[] = [];
  if (f.status) where.push(eq(t.labJobs.status, f.status));
  if (f.kind) where.push(eq(t.labJobs.kind, f.kind));
  if (f.q) {
    const q = like(f.q);
    const n = /^l?-?0*(\d{1,9})$/i.exec(f.q.trim())?.[1];
    where.push(sql`(${t.labJobs.donorName} ilike ${q} or ${t.labJobs.sireName} ilike ${q} or ${t.clients.fullName} ilike ${q} ${n ? sql`or ${t.labJobs.number} = ${Number(n)}` : sql``})`);
  }
  const cond = where.length ? and(...where) : undefined;
  const page = Math.min(Math.max(1, Math.trunc(f.page ?? 1)), 100_000);
  const [items, [{ total }]] = await Promise.all([
    db.select({ job: t.labJobs, client: t.clients.fullName, transfers: transferCount, pregnant: pregnantCount })
      .from(t.labJobs).leftJoin(t.clients, eq(t.clients.id, t.labJobs.clientId)).where(cond).orderBy(desc(t.labJobs.date), desc(t.labJobs.number)).limit(LIMIT).offset((page - 1) * LIMIT),
    db.select({ total: count() }).from(t.labJobs).leftJoin(t.clients, eq(t.clients.id, t.labJobs.clientId)).where(cond),
  ]);
  return { items, total: Number(total), page, limit: LIMIT };
}

/** Rendimiento de todo lo registrado. Cada porcentaje usa solo los trabajos que tienen los dos datos. */
export async function labSummary() {
  const [[a], [p]] = await Promise.all([
    rows<{ total: number; open: number; opus: number; oocytes: number; made: number; from: number }>(sql`
      select count(*)::int as total, (count(*) filter (where status in ('programado','en_proceso')))::int as open,
        (count(*) filter (where kind = 'pive' and oocytes is not null and status <> 'cancelado'))::int as opus,
        coalesce(sum(oocytes) filter (where kind = 'pive' and status <> 'cancelado'), 0)::int as oocytes,
        coalesce(sum(embryos) filter (where viable is not null and status <> 'cancelado'), 0)::int as made,
        coalesce(sum(viable) filter (where embryos is not null and status <> 'cancelado'), 0)::int as "from"
      from lab_jobs`),
    rows<{ yes: number; known: number; waiting: number }>(sql`
      select (count(*) filter (where result = 'prenada'))::int as yes, (count(*) filter (where result <> 'por_confirmar'))::int as known, (count(*) filter (where result = 'por_confirmar'))::int as waiting from lab_transfers`),
  ]);
  return { total: a.total, open: a.open, opus: a.opus, perOpu: a.opus ? a.oocytes / a.opus : null, embryoRate: rate(a.made, a.from), pregnancyRate: rate(p.yes, p.known), known: p.known, waiting: p.waiting };
}

export async function getJob(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [[row], transfers, lots] = await Promise.all([
    db.select({ job: t.labJobs, client: { id: t.clients.id, name: t.clients.fullName, phone: t.clients.phone } }).from(t.labJobs).leftJoin(t.clients, eq(t.clients.id, t.labJobs.clientId)).where(eq(t.labJobs.id, id)),
    db.select().from(t.labTransfers).where(eq(t.labTransfers.jobId, id)).orderBy(asc(t.labTransfers.date), asc(t.labTransfers.createdAt)),
    db.select({ id: t.lots.id, label: t.lots.label, units: t.lots.units, tank: t.tanks.name }).from(t.lots).innerJoin(t.tanks, eq(t.tanks.id, t.lots.tankId)).where(eq(t.lots.jobId, id)),
  ]);
  return row ? { ...row.job, client: row.client, transfers, lots } : null;
}

/** Trabajos en los que un animal fue donadora o toro. */
export const animalJobs = (animalId: string) =>
  db.select({ job: t.labJobs, transfers: transferCount, pregnant: pregnantCount }).from(t.labJobs).where(sql`${t.labJobs.donorId} = ${animalId} or ${t.labJobs.sireId} = ${animalId}`).orderBy(desc(t.labJobs.date)).limit(50);

export async function saveJob(data: z.infer<typeof jobInput>, userId: string, id?: string) {
  // Si el animal es de la casa, el nombre sale de su ficha.
  const own = async (animalId: string | null, name: string | null) => {
    if (!animalId) return { id: null, name };
    const [a] = await db.select({ name: t.animals.name }).from(t.animals).where(eq(t.animals.id, animalId));
    if (!a) throw new Error("Ese animal ya no existe. Elíjalo de nuevo.");
    return { id: animalId, name: a.name };
  };
  const [donor, sire] = await Promise.all([own(data.donorId, data.donorName), own(data.sireId, data.sireName)]);
  const values = { ...data, donorId: donor.id, donorName: donor.name, sireId: sire.id, sireName: sire.name };
  const [row] = id
    ? await db.update(t.labJobs).set(values).where(eq(t.labJobs.id, id)).returning()
    : await db.insert(t.labJobs).values({ ...values, createdBy: userId }).returning();
  if (!row) throw new Error("Este trabajo ya no existe.");
  return row;
}
export async function deleteJob(id: string) { await db.delete(t.labJobs).where(eq(t.labJobs.id, id)); }

export async function saveTransfer(jobId: string, data: z.infer<typeof transferInput>, id?: string) {
  const [row] = id
    ? await db.update(t.labTransfers).set(data).where(and(eq(t.labTransfers.id, id), eq(t.labTransfers.jobId, jobId))).returning()
    : await db.insert(t.labTransfers).values({ ...data, jobId }).returning();
  if (!row) throw new Error("Esta transferencia ya no existe.");
  return row;
}
export async function deleteTransfer(id: string) { await db.delete(t.labTransfers).where(eq(t.labTransfers.id, id)); }

/** Donadoras, toros y clientes para los formularios. */
export async function jobOptions() {
  const [animals, clients] = await Promise.all([
    db.select({ id: t.animals.id, name: t.animals.name, code: t.animals.registration, sex: t.animals.sex }).from(t.animals).where(eq(t.animals.productType, "ejemplar")).orderBy(asc(t.animals.name)),
    clientOptions(),
  ]);
  return { females: animals.filter((a) => a.sex === "hembra"), males: animals.filter((a) => a.sex === "macho"), clients };
}
export const clientOptions = () => db.select({ id: t.clients.id, name: t.clients.fullName }).from(t.clients).orderBy(asc(t.clients.fullName)).limit(2000);
