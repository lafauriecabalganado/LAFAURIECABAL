import { formatCop, formatDate } from "./format";
import { saleNumber } from "./sale-docs";

type Quote = { number: number; discountCop: number; freightCop: number; totalCop: number; ivaCop: number; validUntil: string | null; notes: string | null; items: { quantity: number; priceCop: number; animal: { name: string; breed: { name: string } } }[] };

/** Mensaje de WhatsApp con una o varias cotizaciones. */
export function quotesMessage(quotes: Quote[], seller: string) {
  const many = quotes.length > 1;
  const dates = new Set(quotes.map((q) => q.validUntil));
  const until = dates.size === 1 ? quotes[0].validUntil : null;
  return [
    many ? `Hola, le comparto ${quotes.length} opciones de cotización de ${seller}:` : `Hola, le comparto la cotización de ${seller}:`,
    ...quotes.map((q, i) =>
      [
        many ? `*Opción ${i + 1} · ${saleNumber(q.number)}*` : `*Cotización ${saleNumber(q.number)}*`,
        ...q.items.map((x) => `• ${x.quantity > 1 ? `${x.quantity} × ` : ""}${x.animal.name} (${x.animal.breed.name}): ${formatCop(x.priceCop * x.quantity)}`),
        q.discountCop > 0 && `Descuento: −${formatCop(q.discountCop)}`,
        q.freightCop > 0 && `Flete: ${formatCop(q.freightCop)}`,
        `Total${q.ivaCop ? " con IVA" : ""}: ${formatCop(q.totalCop)}`,
        q.notes,
        !until && q.validUntil && `Válida hasta el ${formatDate(q.validUntil)}`,
      ].filter(Boolean).join("\n"),
    ),
    until && `${many ? "Válidas" : "Válida"} hasta el ${formatDate(until)}.`,
  ].filter(Boolean).join("\n\n");
}
