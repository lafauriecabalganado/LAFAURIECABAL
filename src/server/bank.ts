import "server-only";
/** Banco genético: termos, lotes y movimientos. Las unidades de un lote solo cambian con un movimiento. */
import { asc, count, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import { todayBogota } from "@/lib/format";
import { moveReasons } from "@/lib/lab";
import type { lotInput, moveInput, tankInput } from "@/lib/ranch-validation";

const lotSelect = {
  lot: t.lots,
  tank: t.tanks.name,
  owner: t.clients.fullName,
  product: { id: t.animals.id, name: t.animals.name, units: t.animals.units },
};
const lotQuery = () => db.select(lotSelect).from(t.lots).innerJoin(t.tanks, eq(t.tanks.id, t.lots.tankId)).leftJoin(t.clients, eq(t.clients.id, t.lots.clientId)).leftJoin(t.animals, eq(t.animals.id, t.lots.animalId));
export type LotRow = Awaited<ReturnType<typeof lotQuery>>[number];

export async function bank() {
  const [tanks, lots] = await Promise.all([db.select().from(t.tanks).orderBy(asc(t.tanks.name)), lotQuery().orderBy(asc(t.lots.canister), asc(t.lots.cane), asc(t.lots.label))]);
  // Productos del catálogo cuya cantidad en la página no coincide con lo que hay en los termos.
  const stored = new Map<string, { name: string; page: number; tank: number }>();
  for (const { lot, product } of lots) {
    if (!product?.id || lot.clientId) continue;
    const s = stored.get(product.id) ?? { name: product.name, page: product.units ?? 0, tank: 0 };
    s.tank += lot.units;
    stored.set(product.id, s);
  }
  return { tanks, lots, mismatches: [...stored].filter(([, s]) => s.page !== s.tank).map(([id, s]) => ({ id, ...s })) };
}

export async function getLot(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [[row], moves] = await Promise.all([
    lotQuery().where(eq(t.lots.id, id)),
    db.select({ move: t.lotMoves, by: t.user.name }).from(t.lotMoves).leftJoin(t.user, eq(t.user.id, t.lotMoves.createdBy)).where(eq(t.lotMoves.lotId, id)).orderBy(desc(t.lotMoves.date), desc(t.lotMoves.createdAt)).limit(200),
  ]);
  return row ? { ...row, moves } : null;
}

/** Termos, productos del catálogo y clientes para los formularios. */
export async function bankOptions() {
  const [tanks, products, clients] = await Promise.all([
    db.select({ id: t.tanks.id, name: t.tanks.name }).from(t.tanks).orderBy(asc(t.tanks.name)),
    db.select({ id: t.animals.id, name: t.animals.name, type: t.animals.productType }).from(t.animals).where(sql`${t.animals.productType} in ('pajilla','embrion')`).orderBy(asc(t.animals.name)),
    db.select({ id: t.clients.id, name: t.clients.fullName }).from(t.clients).orderBy(asc(t.clients.fullName)).limit(2000),
  ]);
  return { tanks, products, clients };
}
export type BankOptions = Awaited<ReturnType<typeof bankOptions>>;

export async function saveTank(data: z.infer<typeof tankInput>, id?: string) {
  const [row] = id ? await db.update(t.tanks).set(data).where(eq(t.tanks.id, id)).returning() : await db.insert(t.tanks).values(data).returning();
  if (!row) throw new Error("Este termo ya no existe.");
  return row;
}
export async function deleteTank(id: string) {
  const [{ n }] = await db.select({ n: count() }).from(t.lots).where(eq(t.lots.tankId, id));
  if (n) throw new Error("Este termo todavía tiene material guardado. Páselo a otro termo o bórrelo primero.");
  await db.delete(t.tanks).where(eq(t.tanks.id, id));
}

/** Un producto de pajillas no puede enlazarse a un lote de embriones. */
async function checkProduct(data: z.infer<typeof lotInput>) {
  if (!data.animalId) return;
  const [a] = await db.select({ type: t.animals.productType }).from(t.animals).where(eq(t.animals.id, data.animalId));
  if (a?.type !== data.kind) throw new Error(data.kind === "pajilla" ? "Ese producto del catálogo no es de pajillas." : "Ese producto del catálogo no es de embriones.");
}

export async function createLot(data: z.infer<typeof lotInput>, units: number, userId: string) {
  await checkProduct(data);
  return db.transaction(async (tx) => {
    const [lot] = await tx.insert(t.lots).values({ ...data, units }).returning();
    await tx.insert(t.lotMoves).values({ lotId: lot.id, date: todayBogota(), reason: "entrada", delta: units, note: "Primer ingreso", createdBy: userId });
    return lot;
  });
}
export async function updateLot(id: string, data: z.infer<typeof lotInput>) {
  await checkProduct(data);
  // El trabajo de laboratorio de donde salió no se cambia al editar.
  const values = { ...data, jobId: undefined };
  const [row] = await db.update(t.lots).set(values).where(eq(t.lots.id, id)).returning();
  if (!row) throw new Error("Este material ya no está en el banco.");
  return row;
}
export async function deleteLot(id: string) { await db.delete(t.lots).where(eq(t.lots.id, id)); }

export async function addMove({ lotId, units, ...data }: z.infer<typeof moveInput>, userId: string) {
  return db.transaction(async (tx) => {
    const [lot] = await tx.select().from(t.lots).where(eq(t.lots.id, lotId)).for("update");
    if (!lot) throw new Error("Este material ya no está en el banco.");
    const delta = data.reason === "ajuste" ? units - lot.units : units * moveReasons[data.reason].sign;
    if (!delta) throw new Error(`Ya figuran ${lot.units}: no hay nada que corregir.`);
    if (lot.units + delta < 0) throw new Error(`Solo hay ${lot.units} en el termo.`);
    await tx.insert(t.lotMoves).values({ ...data, lotId, delta, createdBy: userId });
    await tx.update(t.lots).set({ units: lot.units + delta }).where(eq(t.lots.id, lotId));
    return { units: lot.units + delta };
  });
}
