import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, sql, sum, type AnyColumn } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import type { Commission, Sale } from "@/db/schema";
import { randomToken, sha256 } from "@/lib/crypto";
import { itemsLabel } from "@/lib/sale-docs";
import { toBps, type agentInput } from "@/lib/validation";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type AgentInput = z.infer<typeof agentInput>;

const money = (col: ReturnType<typeof sql>) => sql<number>`coalesce(${col}, 0)`.mapWith(Number);

/* ──────────────── Comisionistas ──────────────── */

export async function saveAgent(data: AgentInput, userId: string | null, id?: string) {
  const { commissionPct, ...rest } = data;
  const values = {
    ...rest,
    docType: rest.docType ?? null,
    email: rest.email ?? null,
    commissionBps: toBps(commissionPct),
    dataConsentAt: new Date(),
  };
  const dup = await db.query.agents.findFirst({ where: eq(t.agents.code, values.code), columns: { id: true } });
  if (dup && dup.id !== id) throw new Error(`El código «${values.code}» ya lo usa otro comisionista.`);
  if (id) {
    const prev = await db.query.agents.findFirst({ where: eq(t.agents.id, id), columns: { dataConsentAt: true } });
    const [row] = await db.update(t.agents).set({ ...values, dataConsentAt: prev?.dataConsentAt ?? new Date() }).where(eq(t.agents.id, id)).returning();
    return row;
  }
  const [row] = await db.insert(t.agents).values({ ...values, createdBy: userId }).returning();
  return row;
}

export async function deleteAgent(id: string) {
  const [{ n }] = await db.select({ n: count() }).from(t.commissions).where(eq(t.commissions.agentId, id));
  if (n > 0) throw new Error("Tiene comisiones en su historial, así que no se puede borrar. Edítelo y quítele «Activo»: su link deja de contar visitas y ventas.");
  await db.delete(t.agents).where(eq(t.agents.id, id));
}

export const findActiveAgentByCode = (code: string) =>
  db.query.agents.findFirst({ where: and(eq(t.agents.code, code.toLowerCase()), eq(t.agents.active, true)) });

export const agentOptions = () =>
  db
    .select({ id: t.agents.id, fullName: t.agents.fullName, code: t.agents.code, commissionBps: t.agents.commissionBps, active: t.agents.active })
    .from(t.agents)
    .orderBy(t.agents.fullName);

/** Métricas por comisionista: clics, consultas, clientes, ventas y comisiones por estado. */
async function metrics(agentIds?: string[]) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const only = (col: AnyColumn) => (agentIds ? inArray(col, agentIds) : undefined);
  const [clicks, inquiries, clients, sales, comm] = await Promise.all([
    db
      .select({ agentId: t.referralClicks.agentId, total: count(), last30: sql<number>`count(*) filter (where ${t.referralClicks.createdAt} >= ${since.toISOString()}::timestamptz)`.mapWith(Number) })
      .from(t.referralClicks)
      .where(only(t.referralClicks.agentId))
      .groupBy(t.referralClicks.agentId),
    db.select({ agentId: t.inquiries.agentId, n: count() }).from(t.inquiries).where(and(isNotNull(t.inquiries.agentId), only(t.inquiries.agentId))).groupBy(t.inquiries.agentId),
    db.select({ agentId: t.clients.agentId, n: count() }).from(t.clients).where(and(isNotNull(t.clients.agentId), only(t.clients.agentId))).groupBy(t.clients.agentId),
    db
      .select({
        agentId: t.sales.agentId,
        n: count(),
        value: money(sql`sum(${t.sales.subtotalCop})`),
      })
      .from(t.sales)
      .where(and(isNotNull(t.sales.agentId), inArray(t.sales.status, ["pagada", "entregada"]), only(t.sales.agentId)))
      .groupBy(t.sales.agentId),
    db
      .select({ agentId: t.commissions.agentId, status: t.commissions.status, n: count(), amount: money(sum(t.commissions.amountCop)) })
      .from(t.commissions)
      .where(only(t.commissions.agentId))
      .groupBy(t.commissions.agentId, t.commissions.status),
  ]);
  const out = new Map<string, Metrics>();
  const get = (id: string) => {
    if (!out.has(id)) out.set(id, emptyMetrics());
    return out.get(id)!;
  };
  for (const r of clicks) Object.assign(get(r.agentId), { clicks: Number(r.total), clicks30: r.last30 });
  for (const r of inquiries) get(r.agentId!).inquiries = Number(r.n);
  for (const r of clients) get(r.agentId!).clients = Number(r.n);
  for (const r of sales) Object.assign(get(r.agentId!), { sales: Number(r.n), salesValue: r.value });
  for (const r of comm) get(r.agentId).commissions[r.status] = r.amount;
  return out;
}
export type Metrics = ReturnType<typeof emptyMetrics>;
const emptyMetrics = () => ({
  clicks: 0,
  clicks30: 0,
  inquiries: 0,
  clients: 0,
  sales: 0,
  salesValue: 0,
  commissions: { proyectada: 0, por_pagar: 0, pagada: 0, anulada: 0 } as Record<"proyectada" | "por_pagar" | "pagada" | "anulada", number>,
});

export async function listAgents() {
  const [rows, m] = await Promise.all([db.query.agents.findMany({ orderBy: [desc(t.agents.active), t.agents.fullName] }), metrics()]);
  return rows.map((a) => ({ ...publicAgent(a), metrics: m.get(a.id) ?? emptyMetrics() }));
}

/** Nunca expone el hash del token del panel. */
function publicAgent<A extends { portalTokenHash: string | null }>(a: A) {
  const { portalTokenHash, ...rest } = a;
  return { ...rest, hasPortal: !!portalTokenHash };
}

export async function getAgent(id: string) {
  const a = await db.query.agents.findFirst({ where: eq(t.agents.id, id) });
  if (!a) return null;
  const since = new Date(Date.now() - 29 * 86_400_000);
  since.setHours(0, 0, 0, 0);
  const [m, commissions, clients, inquiries, daily] = await Promise.all([
    metrics([id]),
    listCommissions({ agentId: id }),
    db.query.clients.findMany({ where: eq(t.clients.agentId, id), orderBy: desc(t.clients.createdAt), limit: 50, columns: { id: true, fullName: true, city: true, status: true, createdAt: true } }),
    db.query.inquiries.findMany({ where: eq(t.inquiries.agentId, id), orderBy: desc(t.inquiries.createdAt), limit: 20, with: { animal: { columns: { name: true } } } }),
    clicksByDay(id, since),
  ]);
  return { ...publicAgent(a), metrics: m.get(id) ?? emptyMetrics(), commissions, clients, inquiries, daily };
}

async function clicksByDay(agentId: string, since: Date) {
  const day = sql<string>`to_char(${t.referralClicks.createdAt} at time zone 'America/Bogota', 'YYYY-MM-DD')`;
  const rows = await db
    .select({ day, n: count() })
    .from(t.referralClicks)
    .where(and(eq(t.referralClicks.agentId, agentId), gte(t.referralClicks.createdAt, since)))
    .groupBy(day);
  const map = new Map(rows.map((r) => [r.day, Number(r.n)]));
  return Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86_400_000 + 12 * 3_600_000);
    const key = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(d);
    return { day: key, n: map.get(key) ?? 0 };
  });
}

/** Registra un clic. Ignora repeticiones del mismo visitante en 30 minutos para no inflar cifras. */
export async function recordClick(input: { agentId: string; path: string; animalId?: string | null; ipHash: string | null; device: string }) {
  if (input.ipHash) {
    const recent = await db.query.referralClicks.findFirst({
      where: and(
        eq(t.referralClicks.agentId, input.agentId),
        eq(t.referralClicks.ipHash, input.ipHash),
        gte(t.referralClicks.createdAt, new Date(Date.now() - 30 * 60_000)),
      ),
      columns: { id: true },
    });
    if (recent) return false;
  }
  await db.insert(t.referralClicks).values({ ...input, animalId: input.animalId ?? null });
  return true;
}

/* ──────────────── Comisiones ──────────────── */

const saleStatusToCommission = (s: Sale["status"]): Commission["status"] =>
  s === "cancelada" ? "anulada" : s === "pagada" || s === "entregada" ? "por_pagar" : "proyectada";

/**
 * Crea o actualiza la comisión de una venta (dentro de la transacción de la venta).
 * Una comisión ya pagada queda congelada: no se recalcula ni se borra.
 */
export async function syncCommission(tx: Tx, sale: Sale, pct?: number) {
  const existing = await tx.query.commissions.findFirst({ where: eq(t.commissions.saleId, sale.id) });
  if (existing?.status === "pagada") return existing;
  if (!sale.agentId) {
    if (existing) await tx.delete(t.commissions).where(eq(t.commissions.id, existing.id));
    return null;
  }
  const agent = await tx.query.agents.findFirst({ where: eq(t.agents.id, sale.agentId) });
  if (!agent) throw new Error("Comisionista no encontrado.");
  const rateBps = pct != null ? toBps(pct) : existing && existing.agentId === agent.id ? existing.rateBps : agent.commissionBps;
  const baseCop = sale.subtotalCop; // sin IVA ni flete
  const status = saleStatusToCommission(sale.status);
  const values = {
    agentId: agent.id,
    saleId: sale.id,
    baseCop,
    rateBps,
    amountCop: Math.round((baseCop * rateBps) / 10_000),
    status,
    dueAt: status === "por_pagar" ? (existing?.dueAt ?? new Date()) : null,
    updatedAt: new Date(),
  };
  const [row] = await tx
    .insert(t.commissions)
    .values(values)
    .onConflictDoUpdate({ target: t.commissions.saleId, set: values })
    .returning();

  // El cliente queda atribuido al comisionista que cerró su primera venta.
  await tx
    .update(t.clients)
    .set({ agentId: agent.id })
    .where(and(eq(t.clients.id, sale.clientId), sql`${t.clients.agentId} is null`));
  return row;
}

export async function listCommissions(f: { agentId?: string; status?: string } = {}) {
  const where = [];
  if (f.agentId) where.push(eq(t.commissions.agentId, f.agentId));
  if (f.status) where.push(sql`${t.commissions.status} = ${f.status}`);
  const rows = await db
    .select({
      c: t.commissions,
      agent: { id: t.agents.id, fullName: t.agents.fullName, code: t.agents.code, payoutInfo: t.agents.payoutInfo },
      sale: { id: t.sales.id, saleDate: t.sales.saleDate, status: t.sales.status, number: t.sales.number },
      client: { id: t.clients.id, fullName: t.clients.fullName },
    })
    .from(t.commissions)
    .innerJoin(t.agents, eq(t.agents.id, t.commissions.agentId))
    .innerJoin(t.sales, eq(t.sales.id, t.commissions.saleId))
    .innerJoin(t.clients, eq(t.clients.id, t.sales.clientId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(t.sales.saleDate), desc(t.commissions.createdAt))
    .limit(300);
  const items = rows.length
    ? await db.query.saleItems.findMany({
        where: inArray(t.saleItems.saleId, rows.map((r) => r.sale.id)),
        with: { animal: { columns: { id: true, name: true, slug: true, productType: true } } },
        orderBy: asc(t.saleItems.position),
      })
    : [];
  const bySale = Map.groupBy(items, (i) => i.saleId);
  return rows.map((r) => ({ ...r.c, agent: r.agent, sale: r.sale, client: r.client, items: bySale.get(r.sale.id) ?? [] }));
}
export type CommissionRow = Awaited<ReturnType<typeof listCommissions>>[number];

export async function markCommissionPaid(id: string, paymentRef: string | null, userId: string) {
  const c = await db.query.commissions.findFirst({ where: eq(t.commissions.id, id) });
  if (!c) throw new Error("Comisión no encontrada.");
  if (c.status !== "por_pagar") throw new Error("Solo se pueden pagar comisiones de ventas ya pagadas o entregadas.");
  const [row] = await db
    .update(t.commissions)
    .set({ status: "pagada", paidAt: new Date(), paymentRef, paidBy: userId, updatedAt: new Date() })
    .where(eq(t.commissions.id, id))
    .returning();
  return row;
}

/** Deshace un pago marcado por error: vuelve a calcular el estado según la venta. */
export async function revertCommissionPayment(id: string) {
  return db.transaction(async (tx) => {
    const c = await tx.query.commissions.findFirst({ where: eq(t.commissions.id, id), with: { sale: true } });
    if (!c || c.status !== "pagada") throw new Error("La comisión no está pagada.");
    await tx.update(t.commissions).set({ status: "proyectada", paidAt: null, paymentRef: null, paidBy: null }).where(eq(t.commissions.id, id));
    return syncCommission(tx, c.sale);
  });
}

export async function commissionTotals() {
  const rows = await db
    .select({ status: t.commissions.status, n: count(), amount: money(sum(t.commissions.amountCop)) })
    .from(t.commissions)
    .groupBy(t.commissions.status);
  const out = { proyectada: { n: 0, amount: 0 }, por_pagar: { n: 0, amount: 0 }, pagada: { n: 0, amount: 0 }, anulada: { n: 0, amount: 0 } };
  for (const r of rows) out[r.status] = { n: Number(r.n), amount: r.amount };
  return out;
}

/* ──────────────── Panel privado del comisionista ──────────────── */

/** Genera un nuevo link privado (el anterior deja de funcionar). Devuelve el token en claro una sola vez. */
export async function issuePortalToken(agentId: string) {
  const token = randomToken(24);
  await db.update(t.agents).set({ portalTokenHash: sha256(token), portalTokenAt: new Date() }).where(eq(t.agents.id, agentId));
  return token;
}

export async function revokePortalToken(agentId: string) {
  await db.update(t.agents).set({ portalTokenHash: null, portalTokenAt: null }).where(eq(t.agents.id, agentId));
}

/** Datos que ve el comisionista: solo lo suyo, con nombres de clientes abreviados. */
export async function getPortal(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const a = await db.query.agents.findFirst({ where: and(eq(t.agents.portalTokenHash, sha256(token)), eq(t.agents.active, true)) });
  if (!a) return null;
  const [m, commissions] = await Promise.all([metrics([a.id]), listCommissions({ agentId: a.id })]);
  const short = (n: string) => {
    const [first, ...rest] = n.trim().split(/\s+/);
    return `${first}${rest.length ? ` ${rest[0][0]}.` : ""}`;
  };
  return {
    agent: { fullName: a.fullName, code: a.code, commissionBps: a.commissionBps, city: a.city },
    metrics: m.get(a.id) ?? emptyMetrics(),
    commissions: commissions.map((c) => ({
      id: c.id,
      status: c.status,
      amountCop: c.amountCop,
      baseCop: c.baseCop,
      rateBps: c.rateBps,
      paidAt: c.paidAt,
      saleDate: c.sale.saleDate,
      client: short(c.client.fullName),
      animal: itemsLabel(c.items),
    })),
  };
}

/* ──────────────── API pública (v1) ──────────────── */

export async function apiAgents() {
  const list = await listAgents();
  return list.map((a) => ({
    id: a.id,
    code: a.code,
    fullName: a.fullName,
    city: a.city,
    active: a.active,
    commissionPct: a.commissionBps / 100,
    metrics: a.metrics,
    createdAt: a.createdAt,
  }));
}
