import { audit } from "@/server/audit";
import { todayBogota, labels } from "@/lib/format";
import { saleNumber } from "@/lib/sale-docs";
import { readSaleFilters } from "@/lib/sale-filters";
import { exportSales } from "@/server/sales";
import { getCurrentUser, hasRole } from "@/server/session";

/** Un texto que empieza por =, +, - o @ se ejecutaría como fórmula en Excel. */
const cell = (v: string | number | null | undefined) => {
  if (typeof v === "number") return String(v).replace(".", ",");
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
};

/** Libro de ventas para el contador: una fila por venta, con impuestos, retenciones, factura y pagos. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!hasRole(user, "vendedor")) return new Response("No autorizado", { status: 403 });
  const list = await exportSales(readSaleFilters(Object.fromEntries(new URL(req.url).searchParams)));
  const head = ["Venta", "Fecha", "Estado", "Cliente", "Tipo de documento", "Documento", "Municipio", "Detalle", "Exento", "Excluido", "Gravado", "Descuento", "Subtotal", "IVA", "Flete", "Total factura", "Retenciones", "Neto por recibir", "Pagado", "Saldo", "Factura", "Fecha de factura", "CUFE", "Guía ICA", "Bono de venta"];
  const rows = list.map((s) => {
    const by = (k: string) => s.items.filter((i) => i.ivaKind === k).reduce((a, i) => a + i.quantity * i.priceCop, 0);
    const doc = (k: string) => s.documents.find((d) => d.kind === k && d.status === "listo");
    return [
      saleNumber(s.number), s.saleDate, labels.saleStatus[s.status], s.client.fullName, s.client.docType, s.client.docNumber, [s.client.city, s.client.department].filter(Boolean).join(", "),
      s.items.map((i) => `${i.quantity} ${i.animal.name}${i.animal.registration ? ` (${i.animal.registration})` : ""}`).join("; "),
      by("exento"), by("excluido"), by("gravado"), s.discountCop, s.subtotalCop, s.ivaCop, s.freightCop, s.totalCop, s.withheldCop, s.receivable, s.paid, s.balance,
      doc("factura")?.number, doc("factura")?.issuedOn, doc("factura")?.code, doc("gsmi")?.number, doc("bono_venta")?.number,
    ];
  });
  await audit({ type: "user", id: user!.id }, "sale.export", { type: "sale", id: "lista" }, { rows: rows.length });
  // Punto y coma y BOM: así lo abre bien Excel en español.
  const csv = "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="ventas-${todayBogota()}.csv"`, "cache-control": "no-store" } });
}
