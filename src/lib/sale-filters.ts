import { labels } from "./format";
import type { SaleFilters } from "@/server/sales";

export const saleViews = { saldo: "Con saldo", vencidas: "Pago vencido", documentos: "Faltan documentos" } as const;

/** Filtros de la lista de ventas a partir de la dirección. Los usan la lista y la descarga. */
export function readSaleFilters(sp: Record<string, string | string[] | undefined>): SaleFilters {
  const one = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  // Una fecha que no existe (31 de febrero) se ignora.
  const day = (k: string) => { const v = one(k); const d = v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null; return d && !Number.isNaN(+d) && d.toISOString().startsWith(v!) ? v : undefined; };
  const estado = one("estado");
  const ver = one("ver");
  return { q: one("q")?.slice(0, 80), status: estado && estado in labels.saleStatus ? estado : undefined, view: ver && ver in saleViews ? (ver as SaleFilters["view"]) : undefined, from: day("desde"), to: day("hasta") };
}
export const saleParams = (f: SaleFilters) => ({ q: f.q, estado: f.status, ver: f.view, desde: f.from, hasta: f.to });
export const saleQuery = (f: SaleFilters) => new URLSearchParams(Object.entries(saleParams(f)).filter((e): e is [string, string] => !!e[1])).toString();
