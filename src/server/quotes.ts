import "server-only";
/** Actividad con un cliente y las cotizaciones que se le preparan. La autorización se valida antes de llamar aquí. */
import type { z } from "zod";
import { db } from "@/db";
import { brand } from "@/lib/brand";
import { formatCop, todayBogota } from "@/lib/format";
import { quotesMessage } from "@/lib/quotes";
import { itemsLabel, saleNumber } from "@/lib/sale-docs";
import { saleInput, type interactionInput } from "@/lib/validation";
import { getFiscal } from "./fiscal";
import { clientQuotes, sellableAnimals, writeSale } from "./sales";
import { addInteraction } from "./services";

/** Lo que necesita la ventana para cotizar sin salir de Clientes. */
export async function quoteOptions() {
  const [animals, { rules, seller }] = await Promise.all([sellableAnimals(), getFiscal()]);
  const validUntil = new Date(Date.parse(`${todayBogota()}T12:00:00Z`) + seller.quoteDays * 86_400_000).toISOString().slice(0, 10);
  return { animals, rules, validUntil };
}
export type QuoteOptions = Awaited<ReturnType<typeof quoteOptions>>;

/** Guarda la actividad, el cambio de etapa y las cotizaciones: todo o nada. */
export async function addActivity({ quotes = [], validUntil, ...activity }: z.infer<typeof interactionInput>, userId: string) {
  const fiscal = await getFiscal();
  const ids = await db.transaction(async (tx) => {
    const made: { id: string; number: number }[] = [];
    // La actividad bloquea al cliente; las cotizaciones se anotan en ella con su número.
    for (const q of quotes) made.push(await writeSale(tx, fiscal, saleInput.parse({ ...q, clientId: activity.clientId, status: "cotizada", validUntil: validUntil ?? "" }), userId));
    const names = made.length ? await tx.query.sales.findMany({ where: (s, { inArray }) => inArray(s.id, made.map((m) => m.id)), columns: { number: true, totalCop: true }, with: { items: { columns: { quantity: true }, with: { animal: { columns: { name: true } } }, orderBy: (i, { asc }) => asc(i.position) } }, orderBy: (s, { asc }) => asc(s.number) }) : [];
    const summary = [activity.summary, ...names.map((s) => `${saleNumber(s.number)}: ${itemsLabel(s.items)}, ${formatCop(s.totalCop)}`)].join("\n");
    await addInteraction(tx, { ...activity, summary, userId });
    return made.map((m) => m.id);
  });
  if (!ids.length) return null;
  const list = (await clientQuotes(activity.clientId)).filter((s) => ids.includes(s.id));
  return { ids, list: list.map((s) => ({ id: s.id, label: `${saleNumber(s.number)} · ${itemsLabel(s.items)}`, total: formatCop(s.totalCop) })), message: quotesMessage(list, fiscal.seller.legalName || brand.name), phone: list[0]?.client.phone ?? null };
}
