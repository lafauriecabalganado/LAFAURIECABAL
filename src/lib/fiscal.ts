/** Datos del vendedor y reglas de impuestos: CRM → Configuración → Ventas e impuestos. Nunca salen en la web pública ni en la API. */
import { z } from "zod";
import { defaultRules, type TaxRules } from "./tax";

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`).default("");
const decimal = (v: unknown) => (typeof v === "string" ? Number(v.replace(",", ".")) : v);
const pct = z.preprocess(decimal, z.number("Porcentaje inválido").min(0, "Mínimo 0 %").max(100, "Máximo 100 %"));
const units = z.preprocess(decimal, z.number("Escriba un número").min(0).max(5000));
const money = z.preprocess((v) => (typeof v === "string" ? (/\d/.test(v) ? Number(v.replace(/[^\d]/g, "")) : NaN) : v), z.number("Escriba el valor").int().min(1).max(1_000_000));
const iva = z.object({ kind: z.enum(["exento", "excluido", "gravado"]), pct });

export const sellerSchema = z.object({
  legalName: text(160), docType: z.enum(["NIT", "CC", "CE"]).default("NIT"), docNumber: text(30),
  /** Quien está en el Régimen Simple no soporta retención en la fuente. */
  regime: z.enum(["ordinario", "simple"]).default("ordinario"),
  invoicing: z.boolean().default(true),
  address: text(160), municipality: text(80), department: text(80), phone: text(30), email: text(120),
  farm: text(120), rspp: text(60), brand: text(120), signer: text(120), signerDoc: text(40),
  payTo: text(400), terms: text(1200), quoteDays: z.preprocess(decimal, z.number("Escriba un número").int().min(1).max(365)).default(15),
});
export type Seller = z.infer<typeof sellerSchema>;
export const defaultSeller: Seller = sellerSchema.parse({});

export const fiscalInput = z.object({
  seller: sellerSchema,
  rules: z.object({
    uvt: z.record(z.string().regex(/^\d{4}$/), money),
    iva: z.object({ ejemplar: iva, prenez: iva, pajilla: iva, embrion: iva }),
    reteAgroPct: pct, reteAgroUvt: units, reteComprasPct: pct, reteComprasUvt: units, reteIvaPct: pct,
  }),
});
const bps = (v: number) => Math.round(v * 100);
export function toFiscal({ seller, rules: r }: z.infer<typeof fiscalInput>): Fiscal {
  const one = (v: z.infer<typeof iva>) => ({ kind: v.kind, bps: v.kind === "gravado" ? bps(v.pct) : 0 });
  return {
    seller,
    rules: {
      uvt: r.uvt, iva: { ejemplar: one(r.iva.ejemplar), prenez: one(r.iva.prenez), pajilla: one(r.iva.pajilla), embrion: one(r.iva.embrion) },
      reteAgroBps: bps(r.reteAgroPct), reteAgroUvt: r.reteAgroUvt, reteComprasBps: bps(r.reteComprasPct), reteComprasUvt: r.reteComprasUvt, reteIvaBps: bps(r.reteIvaPct),
    },
  };
}
export type Fiscal = { seller: Seller; rules: TaxRules };
export function mergeFiscal(v?: Record<string, unknown> | null): Fiscal {
  const s = (v ?? {}) as Partial<Fiscal>;
  return { seller: { ...defaultSeller, ...s.seller }, rules: { ...defaultRules, ...s.rules, uvt: { ...defaultRules.uvt, ...s.rules?.uvt }, iva: { ...defaultRules.iva, ...s.rules?.iva } } };
}
