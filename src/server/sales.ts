import "server-only";
/** Ventas: productos, impuestos, pagos, documentos y transporte. La autorización se valida antes de llamar aquí. */
import { and, asc, count, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import type { Sale } from "@/db/schema";
import type { Fiscal } from "@/lib/fiscal";
import { todayBogota } from "@/lib/format";
import { missingDocs, type DocContext } from "@/lib/sale-docs";
import { computeSale, isLive, taxDefaults, type SaleTax } from "@/lib/tax";
import type { documentInput, paymentInput, saleInput, saleStatusInput, transportInput } from "@/lib/validation";
import { syncCommission } from "./agents";
import { rows } from "./analytics";
import { getFiscal } from "./fiscal";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Line = { animalId: string; quantity: number };
type Status = Sale["status"];
const holds = (s: Status) => s !== "cotizada" && s !== "cancelada";
const closed = (s: Status) => s === "pagada" || s === "entregada";
const money = (n: number) => `$ ${n.toLocaleString("es-CO")}`;

/* ─────────────── Consultas ─────────────── */

const like = (q: string) => `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
const paidSql = sql`coalesce((select sum(p.amount_cop) from sale_payments p where p.sale_id = ${t.sales.id}), 0)`;
const balanceSql = sql`(${t.sales.totalCop} - ${t.sales.withheldCop} - ${paidSql})`;

export type SaleFilters = { q?: string; status?: string; view?: "saldo" | "vencidas" | "documentos"; from?: string; to?: string; clientId?: string; agentId?: string; page?: number; limit?: number };

function conditions(f: SaleFilters) {
  const where: SQL[] = [];
  if (f.status) where.push(sql`${t.sales.status} = ${f.status}`);
  if (f.clientId) where.push(eq(t.sales.clientId, f.clientId));
  if (f.agentId) where.push(eq(t.sales.agentId, f.agentId));
  if (f.from) where.push(sql`${t.sales.saleDate} >= ${f.from}`);
  if (f.to) where.push(sql`${t.sales.saleDate} <= ${f.to}`);
  if (f.view === "saldo" || f.view === "vencidas") where.push(sql`${t.sales.status} in ('reservada','pagada','entregada') and ${balanceSql} > 0`);
  if (f.view === "vencidas") where.push(sql`${t.sales.dueDate} < ${todayBogota()}`);
  if (f.q) {
    const q = like(f.q);
    const n = /^v?-?0*(\d{1,9})$/i.exec(f.q.trim())?.[1];
    where.push(sql`(
      exists (select 1 from clients c where c.id = ${t.sales.clientId} and (c.full_name ilike ${q} or c.doc_number ilike ${q} or c.farm_name ilike ${q}))
      or exists (select 1 from sale_items i join animals a on a.id = i.animal_id where i.sale_id = ${t.sales.id} and (a.name ilike ${q} or a.registration ilike ${q} or a.trace_id ilike ${q}))
      or exists (select 1 from sale_documents d where d.sale_id = ${t.sales.id} and d.number ilike ${q})
      ${n ? sql`or ${t.sales.number} = ${Number(n)}` : sql``})`);
  }
  return where.length ? and(...where) : undefined;
}

const saleParts = {
  client: { columns: { id: true, fullName: true, type: true, docType: true, docNumber: true, phone: true, email: true, city: true, department: true, farmName: true } },
  items: { with: { animal: { columns: { id: true, name: true, slug: true, registration: true, traceId: true, eid: true, productType: true, sex: true, category: true, birthDate: true, color: true, weightKg: true }, with: { breed: { columns: { name: true } } } } }, orderBy: asc(t.saleItems.position) },
  payments: { orderBy: asc(t.salePayments.createdAt) },
  documents: true,
  commission: true,
  agent: { columns: { id: true, fullName: true } },
} as const;

async function load(where?: SQL, page?: { limit: number; offset: number }) {
  // Primero los identificadores (filtros y orden); luego cada venta con sus partes.
  const base = db.select({ id: t.sales.id }).from(t.sales).where(where).orderBy(desc(t.sales.saleDate), desc(t.sales.number));
  const ids = (page ? await base.limit(page.limit).offset(page.offset) : await base).map((r) => r.id);
  if (!ids.length) return [];
  const [found, { seller }] = await Promise.all([db.query.sales.findMany({ where: inArray(t.sales.id, ids), with: saleParts }), getFiscal()]);
  const at = new Map(ids.map((id, i) => [id, i]));
  return found.sort((a, b) => at.get(a.id)! - at.get(b.id)!).map((s) => enrich(s, seller.invoicing));
}

type Loaded = Awaited<ReturnType<typeof findOne>>;
export type SaleParts = NonNullable<Loaded>;
const findOne = (id: string) => db.query.sales.findFirst({ where: eq(t.sales.id, id), with: saleParts });

function enrich(s: SaleParts, invoicing: boolean) {
  const paid = s.payments.reduce((a, p) => a + p.amountCop, 0);
  const receivable = s.totalCop - s.withheldCop;
  const today = todayBogota();
  const context: DocContext = { types: s.items.map((i) => i.animal.productType), registered: s.items.some((i) => i.animal.registration), withheld: s.withheldCop > 0, invoicing, purpose: s.transport.purpose };
  // Ya entregada, lo que cuenta es que los documentos estuvieran vigentes el día del viaje.
  const asOf = s.status === "entregada" ? (s.transport.date ?? "") : today;
  const balance = s.status === "cancelada" ? 0 : receivable - paid;
  return {
    ...s, paid, receivable, balance, context, asOf,
    overdue: s.status !== "cotizada" && balance > 0 && !!s.dueDate && s.dueDate < today,
    expired: s.status === "cotizada" && !!s.validUntil && s.validUntil < today,
    missing: s.status === "cotizada" || s.status === "cancelada" ? [] : missingDocs(context, s.documents, s.transport, asOf),
  };
}
export type FullSale = ReturnType<typeof enrich>;

export async function listSales(f: SaleFilters = {}) {
  const limit = f.limit ?? 50;
  const page = f.page ?? 1;
  const cond = conditions(f);
  if (f.view === "documentos") {
    // Qué documentos exige cada venta depende de sus animales, así que se decide aquí y no en la base.
    const open = sql`${t.sales.status} in ('reservada','pagada','entregada')`;
    const all = (await load(cond ? and(cond, open) : open)).filter((s) => s.missing.length);
    return { items: all.slice((page - 1) * limit, page * limit), total: all.length, page, limit };
  }
  const [items, [{ total }]] = await Promise.all([load(cond, { limit, offset: (page - 1) * limit }), db.select({ total: count() }).from(t.sales).where(cond)]);
  return { items, total: Number(total), page, limit };
}

export async function exportSales(f: SaleFilters) {
  return f.view === "documentos" ? (await listSales({ ...f, page: 1, limit: 5000 })).items : load(conditions(f), { limit: 5000, offset: 0 });
}

export async function getSale(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [s, { seller }] = await Promise.all([findOne(id), getFiscal()]);
  return s ? enrich(s, seller.invoicing) : null;
}

/** Cotizaciones abiertas de un cliente, de la primera a la última. */
export async function clientQuotes(clientId: string) {
  return (await load(and(eq(t.sales.clientId, clientId), eq(t.sales.status, "cotizada")))).sort((a, b) => a.number - b.number);
}

export async function salesSummary() {
  const today = todayBogota();
  const month = `${today.slice(0, 7)}-01`;
  const [[n], pending] = await Promise.all([
    rows<{ month: number; monthN: number; due: number; dueN: number; late: number; lateN: number; quotes: number; quotesN: number; iva: number; withheld: number }>(sql`
      with s as (select sales.*, total_cop - withheld_cop - coalesce((select sum(amount_cop) from sale_payments p where p.sale_id = sales.id), 0) as balance from sales)
      select coalesce(sum(subtotal_cop) filter (where status in ('pagada','entregada') and sale_date >= ${month}), 0)::float8 as month,
        (count(*) filter (where status in ('pagada','entregada') and sale_date >= ${month}))::int as "monthN",
        coalesce(sum(balance) filter (where status in ('reservada','pagada','entregada') and balance > 0), 0)::float8 as due,
        (count(*) filter (where status in ('reservada','pagada','entregada') and balance > 0))::int as "dueN",
        coalesce(sum(balance) filter (where status in ('reservada','pagada','entregada') and balance > 0 and due_date < ${today}), 0)::float8 as late,
        (count(*) filter (where status in ('reservada','pagada','entregada') and balance > 0 and due_date < ${today}))::int as "lateN",
        coalesce(sum(subtotal_cop) filter (where status = 'cotizada'), 0)::float8 as quotes,
        (count(*) filter (where status = 'cotizada'))::int as "quotesN",
        coalesce(sum(iva_cop) filter (where status in ('pagada','entregada') and sale_date >= ${month}), 0)::float8 as iva,
        coalesce(sum(withheld_cop) filter (where status in ('pagada','entregada') and sale_date >= ${month}), 0)::float8 as withheld
      from s`),
    listSales({ view: "documentos", limit: 1 }),
  ]);
  return { ...n, documents: pending.total };
}

/** Animales y productos que se pueden vender, con sus datos para la calculadora. */
export async function sellableAnimals(saleId?: string) {
  const mine = saleId ? (await db.select({ id: t.saleItems.animalId }).from(t.saleItems).where(eq(t.saleItems.saleId, saleId))).map((r) => r.id) : [];
  const list = await db
    .select({ id: t.animals.id, name: t.animals.name, registration: t.animals.registration, traceId: t.animals.traceId, breed: t.breeds.name, type: t.animals.productType, price: t.animals.priceCop, units: t.animals.units, status: t.animals.status })
    .from(t.animals)
    .innerJoin(t.breeds, eq(t.breeds.id, t.animals.breedId))
    .where(mine.length ? sql`(${t.animals.status} not in ('vendido','no_disponible') or ${inArray(t.animals.id, mine)})` : sql`${t.animals.status} not in ('vendido','no_disponible')`)
    .orderBy(asc(t.animals.name));
  return list;
}
export type Sellable = Awaited<ReturnType<typeof sellableAnimals>>[number];

/* ─────────────── Inventario ─────────────── */

/** Ajusta el inventario según lo que apartaba la venta antes y lo que aparta ahora. Llamar con la venta ya guardada (o borrada). */
async function syncStock(tx: Tx, before: Line[], after: Line[]) {
  const used = (l: Line[], id: string) => l.reduce((a, x) => a + (x.animalId === id ? x.quantity : 0), 0);
  for (const id of new Set([...before, ...after].map((l) => l.animalId))) {
    const [animal] = await tx.select().from(t.animals).where(eq(t.animals.id, id)).for("update");
    if (!animal) continue;
    const was = used(before, id);
    const now = used(after, id);
    if (isLive(animal.productType)) {
      const found = await tx.select({ status: t.sales.status }).from(t.saleItems).innerJoin(t.sales, eq(t.sales.id, t.saleItems.saleId)).where(eq(t.saleItems.animalId, id));
      const active = found.filter((r) => holds(r.status));
      const status = active.some((r) => r.status !== "reservada") ? "vendido" : active.length ? "reservado" : "disponible";
      // Un animal retirado del catálogo no vuelve a ofrecerse solo.
      if (status === "disponible" && animal.status === "no_disponible") continue;
      await tx.update(t.animals).set({ status }).where(eq(t.animals.id, id));
    } else if (animal.units != null && was !== now) {
      const left = animal.units + was - now;
      if (left < 0) throw new Error(`Solo quedan ${animal.units + was} unidades de ${animal.name}.`);
      const status = left === 0 ? "vendido" : animal.status === "vendido" ? "disponible" : animal.status;
      await tx.update(t.animals).set({ units: left, status }).where(eq(t.animals.id, id));
    }
  }
}

/** Un animal solo puede estar apartado en una venta a la vez. */
async function assertFree(tx: Tx, saleId: string, lines: Line[]) {
  if (!lines.length) return;
  const [taken] = await tx
    .select({ name: t.animals.name, number: t.sales.number })
    .from(t.saleItems)
    .innerJoin(t.sales, eq(t.sales.id, t.saleItems.saleId))
    .innerJoin(t.animals, eq(t.animals.id, t.saleItems.animalId))
    .where(and(inArray(t.saleItems.animalId, lines.map((l) => l.animalId)), ne(t.saleItems.saleId, saleId), sql`${t.sales.status} in ('reservada','pagada','entregada')`, sql`${t.animals.productType} in ('ejemplar','prenez')`))
    .limit(1);
  if (taken) throw new Error(`${taken.name} ya está apartado en la venta V-${String(taken.number).padStart(4, "0")}.`);
}

/* ─────────────── Guardar ─────────────── */

const paidOf = async (tx: Tx, saleId: string) => Number((await tx.select({ n: sql<string>`coalesce(sum(${t.salePayments.amountCop}), 0)` }).from(t.salePayments).where(eq(t.salePayments.saleId, saleId)))[0].n);

type Payment = { date: string; method?: string | null; reference?: string | null };
/** Deja todo coherente después de cambiar una venta: pagos, estado, inventario, comisión y etapa del cliente. */
async function settle(tx: Tx, sale: Sale, before: { status: Status; lines: Line[] } | null, lines: Line[], userId: string | null, opts: { pct?: number; payment?: Payment } = {}) {
  let row = sale;
  const paid = await paidOf(tx, row.id);
  const receivable = row.totalCop - row.withheldCop;
  if (paid > receivable && row.status !== "cancelada") throw new Error(`Esta venta ya tiene pagos por ${money(paid)}, más que lo que queda por cobrar (${money(receivable)}). Corrija o borre un pago primero.`);
  if (row.status === "pagada" && paid < receivable) {
    if (before?.status !== "pagada") {
      const p = opts.payment;
      await tx.insert(t.salePayments).values({ saleId: row.id, amountCop: receivable - paid, date: p?.date ?? row.saleDate, method: p?.method ?? row.paymentMethod, reference: p?.reference ?? null, createdBy: userId });
    } else {
      // Subió el valor o se borró un pago: ya no está pagada del todo.
      [row] = await tx.update(t.sales).set({ status: "reservada" }).where(eq(t.sales.id, row.id)).returning();
    }
  }
  if (holds(row.status)) await assertFree(tx, row.id, lines);
  await syncCommission(tx, row, opts.pct);
  await syncStock(tx, before && holds(before.status) ? before.lines : [], holds(row.status) ? lines : []);
  if (closed(row.status)) {
    const client = await tx.query.clients.findFirst({ where: eq(t.clients.id, row.clientId), columns: { status: true } });
    if (client && client.status !== "activo") {
      await tx.update(t.clients).set({ status: "activo" }).where(eq(t.clients.id, row.clientId));
      await tx.insert(t.interactions).values({ clientId: row.clientId, type: "nota", summary: "Se registró su compra en Ventas.", fromStage: client.status, toStage: "activo", userId });
    }
  }
  return row;
}

async function locked(tx: Tx, id: string) {
  const [sale] = await tx.select().from(t.sales).where(eq(t.sales.id, id)).for("update");
  if (!sale) throw new Error("Esta venta ya no existe.");
  const lines = await tx.select().from(t.saleItems).where(eq(t.saleItems.saleId, id));
  return { sale, lines };
}

export async function saveSale(input: z.infer<typeof saleInput>, userId: string | null, id?: string) {
  const fiscal = await getFiscal();
  return db.transaction((tx) => writeSale(tx, fiscal, input, userId, id));
}

/** Guarda la venta dentro de una transacción ya abierta. */
export async function writeSale(tx: Tx, { rules, seller }: Fiscal, input: z.infer<typeof saleInput>, userId: string | null, id?: string) {
  const { commissionPct, items, tax: sent, ...data } = input;
  const prev = id ? await locked(tx, id) : null;
  const client = await tx.query.clients.findFirst({ where: eq(t.clients.id, data.clientId), columns: { agentId: true, type: true, farmName: true, city: true, department: true } });
  if (!client) throw new Error("Cliente no encontrado.");
  const animals = new Map((await tx.select({ id: t.animals.id, name: t.animals.name, type: t.animals.productType }).from(t.animals).where(inArray(t.animals.id, items.map((i) => i.animalId)))).map((a) => [a.id, a]));
  if (animals.size !== items.length) throw new Error(new Set(items.map((i) => i.animalId)).size < items.length ? "Hay un animal o producto repetido. Déjelo una sola vez." : "Uno de los animales o productos ya no existe.");
  const lines = items.map((i) => {
    const a = animals.get(i.animalId)!;
    if (isLive(a.type) && i.quantity !== 1) throw new Error(`${a.name} es un solo animal: la cantidad debe ser 1.`);
    const base = rules.iva[a.type];
    const ivaKind = i.ivaKind ?? base.kind;
    return { ...i, type: a.type, ivaKind, ivaBps: ivaKind === "gravado" ? (i.ivaBps ?? (base.bps || 1900)) : 0 };
  });
  const tax: SaleTax = { ...taxDefaults(rules, client.type === "empresa" && seller.regime !== "simple"), ...prev?.sale.tax, ...sent };
  const gross = lines.reduce((a, l) => a + l.quantity * l.priceCop, 0);
  if (data.discountCop > gross) throw new Error("El descuento no puede ser mayor que el valor de los productos.");
  const m = computeSale({ items: lines, discountCop: data.discountCop, freightCop: data.freightCop, date: data.saleDate, tax, rules });

  // Comisionista: el elegido; si no se indicó, el de la venta anterior o el que trajo al cliente.
  const agentId = (data.agentId !== undefined ? data.agentId : prev ? prev.sale.agentId : client.agentId) ?? null;
  if (prev) {
    const commission = await tx.query.commissions.findFirst({ where: eq(t.commissions.saleId, prev.sale.id), columns: { status: true } });
    if (commission?.status === "pagada" && (agentId !== prev.sale.agentId || m.subtotal !== prev.sale.subtotalCop)) {
      throw new Error("La comisión de esta venta ya se pagó. Para cambiar el valor o el comisionista, primero deshaga ese pago en Comisionistas.");
    }
  }
  const values = { ...data, status: data.status ?? prev?.sale.status ?? "cotizada", agentId, tax, subtotalCop: m.subtotal, ivaCop: m.iva, totalCop: m.total, withheldCop: m.withheld };
  let row: Sale;
  if (prev) {
    [row] = await tx.update(t.sales).set(values).where(eq(t.sales.id, prev.sale.id)).returning();
    await tx.delete(t.saleItems).where(eq(t.saleItems.saleId, row.id));
  } else {
    const place = (city?: string | null, department?: string | null) => [city, department].filter(Boolean).join(", ") || undefined;
    const transport = lines.some((l) => isLive(l.type))
      ? { originFarm: seller.farm || undefined, originRspp: seller.rspp || undefined, originPlace: place(seller.municipality, seller.department), destFarm: client.farmName ?? undefined, destPlace: place(client.city, client.department) }
      : {};
    [row] = await tx.insert(t.sales).values({ ...values, transport, createdBy: userId }).returning();
  }
  await tx.insert(t.saleItems).values(lines.map((l, position) => ({ saleId: row.id, animalId: l.animalId, position, quantity: l.quantity, priceCop: l.priceCop, ivaKind: l.ivaKind, ivaBps: l.ivaBps })));
  return settle(tx, row, prev && { status: prev.sale.status, lines: prev.lines }, lines, userId, { pct: commissionPct });
}

export async function setSaleStatus({ id, status, ...payment }: z.infer<typeof saleStatusInput>, userId: string) {
  return db.transaction(async (tx) => {
    const { sale, lines } = await locked(tx, id);
    const [row] = await tx.update(t.sales).set({ status }).where(eq(t.sales.id, id)).returning();
    return { from: sale.status, sale: await settle(tx, row, { status: sale.status, lines }, lines, userId, { payment }) };
  });
}

export async function deleteSale(id: string) {
  return db.transaction(async (tx) => {
    const { sale, lines } = await locked(tx, id);
    const commission = await tx.query.commissions.findFirst({ where: eq(t.commissions.saleId, id), columns: { status: true } });
    if (commission?.status === "pagada") throw new Error("La comisión de esta venta ya se pagó. Para borrarla, primero deshaga ese pago en Comisionistas.");
    const invoice = await tx.query.saleDocuments.findFirst({ where: and(eq(t.saleDocuments.saleId, id), eq(t.saleDocuments.kind, "factura"), eq(t.saleDocuments.status, "listo")), columns: { number: true } });
    if (invoice) throw new Error(`Esta venta tiene la factura ${invoice.number ?? ""} registrada. Anúlela con una nota crédito y pase la venta a Cancelada, para conservar el soporte.`);
    await tx.delete(t.sales).where(eq(t.sales.id, id)); // con ella se borran productos, pagos, documentos y comisión sin pagar
    await syncStock(tx, holds(sale.status) ? lines : [], []);
    return sale;
  });
}

/* ─────────────── Pagos ─────────────── */

export async function addPayment({ saleId, ...data }: z.infer<typeof paymentInput>, userId: string) {
  return db.transaction(async (tx) => {
    const { sale, lines } = await locked(tx, saleId);
    if (sale.status === "cancelada") throw new Error("La venta está cancelada. Reábrala para registrar pagos.");
    const balance = sale.totalCop - sale.withheldCop - (await paidOf(tx, saleId));
    if (data.amountCop > balance) throw new Error(balance > 0 ? `El saldo es de ${money(balance)}. El pago no puede ser mayor.` : "Esta venta ya está pagada por completo.");
    await tx.insert(t.salePayments).values({ ...data, saleId, createdBy: userId });
    // Un abono aparta los animales; con el saldo en cero la venta queda pagada.
    const status: Status = sale.status === "entregada" ? "entregada" : data.amountCop === balance ? "pagada" : sale.status === "cotizada" ? "reservada" : sale.status;
    const [row] = status === sale.status ? [sale] : await tx.update(t.sales).set({ status }).where(eq(t.sales.id, saleId)).returning();
    return settle(tx, row, { status: sale.status, lines }, lines, userId);
  });
}

export async function deletePayment(id: string, userId: string) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(t.salePayments).where(eq(t.salePayments.id, id));
    if (!payment) throw new Error("Este pago ya no existe.");
    const { sale, lines } = await locked(tx, payment.saleId);
    await tx.delete(t.salePayments).where(eq(t.salePayments.id, id));
    await settle(tx, sale, { status: sale.status, lines }, lines, userId);
  });
}

/* ─────────────── Documentos y transporte ─────────────── */

export async function saveDocument({ saleId, kind, ...data }: z.infer<typeof documentInput>) {
  const values = data.status === "no_aplica" ? { status: data.status, notes: data.notes, number: null, code: null, issuer: null, issuedOn: null, expiresOn: null, url: null } : data;
  const sale = await db.query.sales.findFirst({ where: eq(t.sales.id, saleId), columns: { id: true } });
  if (!sale) throw new Error("Esta venta ya no existe.");
  const [row] = await db
    .insert(t.saleDocuments)
    .values({ saleId, kind, ...values })
    .onConflictDoUpdate({ target: [t.saleDocuments.saleId, t.saleDocuments.kind], set: { ...values, updatedAt: new Date() } })
    .returning();
  return row;
}
export async function deleteDocument(id: string) {
  const [row] = await db.delete(t.saleDocuments).where(eq(t.saleDocuments.id, id)).returning({ kind: t.saleDocuments.kind });
  if (!row) throw new Error("Este documento ya no está registrado.");
}

export async function saveTransport({ saleId, ...data }: z.infer<typeof transportInput>) {
  const transport = Object.fromEntries(Object.entries(data).filter(([, v]) => v != null && v !== ""));
  const [row] = await db.update(t.sales).set({ transport }).where(eq(t.sales.id, saleId)).returning({ id: t.sales.id });
  if (!row) throw new Error("Esta venta ya no existe.");
}
