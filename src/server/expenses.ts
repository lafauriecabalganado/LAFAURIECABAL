import "server-only";
import { desc, eq, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { db, t } from "@/db";
import type { costsInput, expenseInput } from "@/lib/validation";

export const listExpenses = (limit = 200) => db.select().from(t.expenses).orderBy(desc(t.expenses.date), desc(t.expenses.createdAt)).limit(limit);

export async function saveExpense(data: z.infer<typeof expenseInput>, userId: string, id?: string) {
  const [row] = id
    ? await db.update(t.expenses).set(data).where(eq(t.expenses.id, id)).returning()
    : await db.insert(t.expenses).values({ ...data, createdBy: userId }).returning();
  if (!row) throw new Error("Ese gasto ya no existe.");
  return row;
}
export async function deleteExpense(id: string) {
  const [row] = await db.delete(t.expenses).where(eq(t.expenses.id, id)).returning();
  return row;
}

/** Bovinos y productos con su costo. Primero los vendidos sin costo, que son los que descuadran la utilidad. */
export const listCosts = () =>
  db
    .select({ id: t.animals.id, name: t.animals.name, breed: t.breeds.name, type: t.animals.productType, status: t.animals.status, price: t.animals.priceCop, cost: t.animalCosts.costCop })
    .from(t.animals)
    .innerJoin(t.breeds, eq(t.breeds.id, t.animals.breedId))
    .leftJoin(t.animalCosts, eq(t.animalCosts.animalId, t.animals.id))
    .orderBy(sql`(${t.animalCosts.costCop} is null and ${t.animals.status} = 'vendido') desc`, sql`${t.animalCosts.costCop} is null desc`, t.animals.name);

export async function saveCosts(costs: z.infer<typeof costsInput>) {
  const set = costs.filter((c) => c.costCop != null).map((c) => ({ animalId: c.animalId, costCop: c.costCop!, updatedAt: new Date() }));
  const clear = costs.filter((c) => c.costCop == null).map((c) => c.animalId);
  await db.transaction(async (tx) => {
    if (clear.length) await tx.delete(t.animalCosts).where(inArray(t.animalCosts.animalId, clear));
    if (set.length)
      await tx.insert(t.animalCosts).values(set).onConflictDoUpdate({ target: t.animalCosts.animalId, set: { costCop: sql`excluded.cost_cop`, updatedAt: new Date() } });
  });
}
