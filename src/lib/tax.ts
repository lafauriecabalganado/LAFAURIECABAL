/**
 * Impuestos de una venta en Colombia. Sirve igual en el formulario y en el servidor.
 * Las tarifas son valores de partida: se cambian en Configuración → Ventas e impuestos, y cada venta guarda las suyas.
 * Fuentes: Estatuto Tributario arts. 424, 447, 477 y 437-1; Oficio DIAN 580 de 2022 (embriones); Decreto 572 de 2025 (retención);
 * Resolución DIAN 45 de 2026 (UVT 2027); Ley 14 de 1983 art. 39 (ICA).
 */
export type ProductType = "ejemplar" | "embrion" | "pajilla" | "prenez";
export type IvaKind = "exento" | "excluido" | "gravado";
export const ivaKinds: Record<IvaKind, string> = { exento: "Exento (0 %)", excluido: "Excluido", gravado: "Gravado" };

export type TaxRules = {
  uvt: Record<string, number>;
  iva: Record<ProductType, { kind: IvaKind; bps: number }>;
  /** Retención en la fuente de animales vivos (bienes pecuarios sin procesamiento industrial). */
  reteAgroBps: number;
  reteAgroUvt: number;
  /** Retención por compras generales: semen y embriones. */
  reteComprasBps: number;
  reteComprasUvt: number;
  reteIvaBps: number;
};

export const defaultRules: TaxRules = {
  uvt: { "2025": 49_799, "2026": 52_374, "2027": 55_673 },
  iva: {
    ejemplar: { kind: "exento", bps: 0 },
    prenez: { kind: "exento", bps: 0 },
    pajilla: { kind: "excluido", bps: 0 },
    embrion: { kind: "gravado", bps: 1900 },
  },
  reteAgroBps: 150,
  reteAgroUvt: 70,
  reteComprasBps: 250,
  reteComprasUvt: 10,
  reteIvaBps: 1500,
};

/** Lo que se decide en cada venta. */
export type SaleTax = {
  /** El comprador practica retención en la fuente. */
  rete: boolean;
  reteAgroBps: number;
  reteComprasBps: number;
  /** El comprador es agente retenedor de IVA. */
  reteIva: boolean;
  reteIvaBps: number;
  /** ReteICA en tarifa por mil. */
  reteIcaMil: number;
};
export const taxDefaults = (r: TaxRules, rete = false): SaleTax => ({ rete, reteAgroBps: r.reteAgroBps, reteComprasBps: r.reteComprasBps, reteIva: false, reteIvaBps: r.reteIvaBps, reteIcaMil: 0 });

export const isLive = (t: ProductType) => t === "ejemplar" || t === "prenez";

/** UVT del año de la venta. Si aún no está registrada, usa la última anterior y avisa. */
export function uvtFor(date: string, rules: TaxRules) {
  const year = date.slice(0, 4);
  const years = Object.keys(rules.uvt).filter((y) => rules.uvt[y] > 0).sort();
  if (rules.uvt[year]) return { year, value: rules.uvt[year], exact: true };
  const near = years.filter((y) => y < year).at(-1) ?? years[0];
  return { year: near, value: rules.uvt[near] ?? 0, exact: false };
}

/** Entre el 7 de mayo y el 30 de junio de 2026 estuvo suspendido el Decreto 572 y rigió la base anterior, de 92 UVT. */
const agroUvt = (date: string, rules: TaxRules) => (rules.reteAgroUvt === 70 && date >= "2026-05-07" && date <= "2026-06-30" ? 92 : rules.reteAgroUvt);

export type TaxItem = { type: ProductType; quantity: number; priceCop: number; ivaKind: IvaKind; ivaBps: number };
type Input = { items: TaxItem[]; discountCop: number; freightCop: number; date: string; tax: SaleTax; rules: TaxRules };

export function computeSale({ items, discountCop, freightCop, date, tax, rules }: Input) {
  const lines = items.map((i) => i.quantity * i.priceCop);
  const gross = lines.reduce((a, b) => a + b, 0);
  const discount = Math.min(discountCop, gross);
  const subtotal = gross - discount;
  const share = lines.map((v) => (gross ? v / gross : 0));
  const net = share.map((s) => subtotal * s);
  // Los acarreos que cobra el vendedor hacen parte de la base del IVA (art. 447 E.T.).
  const iva = Math.round(items.reduce((a, i, k) => a + (i.ivaKind === "gravado" ? ((net[k] + freightCop * share[k]) * i.ivaBps) / 10_000 : 0), 0));
  const uvt = uvtFor(date, rules);
  const sumOf = (live: boolean) => Math.round(items.reduce((a, i, k) => a + (isLive(i.type) === live ? net[k] : 0), 0));
  const group = (key: "agro" | "compras", base: number, units: number, bps: number) => {
    const min = Math.round(units * uvt.value);
    const reaches = base > 0 && base >= min;
    return { key, base, units, min, bps, reaches, amount: tax.rete && reaches ? Math.round((base * bps) / 10_000) : 0 };
  };
  const rete = [
    group("agro", sumOf(true), agroUvt(date, rules), tax.reteAgroBps),
    group("compras", sumOf(false), rules.reteComprasUvt, tax.reteComprasBps),
  ].filter((g) => g.base > 0);
  const ivaBase = Math.round(items.reduce((a, i, k) => a + (i.ivaKind === "gravado" ? net[k] : 0), 0));
  const reteIva = tax.reteIva && iva > 0 && ivaBase >= rules.reteComprasUvt * uvt.value ? Math.round((iva * tax.reteIvaBps) / 10_000) : 0;
  const reteIca = Math.round((subtotal * tax.reteIcaMil) / 1000);
  const total = subtotal + freightCop + iva;
  const withheld = rete.reduce((a, g) => a + g.amount, 0) + reteIva + reteIca;
  return { gross, discount, subtotal, freight: freightCop, iva, total, uvt, rete, reteIva, reteIca, withheld, net: total - withheld };
}
export type SaleMath = ReturnType<typeof computeSale>;
export const bpsText = (bps: number) => `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(bps / 100)} %`;
export const reteLabels = { agro: "Retefuente (animales)", compras: "Retefuente (semen y embriones)" } as const;
