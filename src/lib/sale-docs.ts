/** Documentos de una venta: quién los expide, cuándo se piden y de dónde sale la exigencia. */
import { isLive, type ProductType } from "./tax";

export type DocLevel = "obligatorio" | "verificar" | "recomendado";
export const levelLabels: Record<DocLevel, string> = { obligatorio: "Obligatorio", verificar: "Verificar", recomendado: "Recomendado" };
export const docGroups = { venta: "Venta", sanidad: "Sanidad animal", movilizacion: "Movilización" } as const;

const ICA = "https://normograma.invima.gov.co/compilacion/docs/resolucion_ica_8940_2024.htm";
const D3149 = "https://www.medellin.gov.co/normograma/docs/astrea/docs/decreto_3149_2006.htm";

export const purposes = { cria: "Cría", levante: "Levante", ceba: "Ceba", reproduccion: "Reproducción", exposicion: "Feria o exposición", sacrificio: "Sacrificio" } as const;
export type Purpose = keyof typeof purposes;

export type Transport = {
  date?: string; purpose?: Purpose; plate?: string; company?: string; driver?: string; driverDoc?: string; driverPhone?: string;
  originFarm?: string; originRspp?: string; originPlace?: string; destFarm?: string; destRspp?: string; destPlace?: string; notes?: string;
};

export type DocContext = { types: ProductType[]; registered: boolean; withheld: boolean; invoicing: boolean; purpose?: Purpose };
type Def = {
  label: string; group: keyof typeof docGroups; who: string; why: string; source?: string;
  level: (c: { live: boolean; genetic: boolean } & DocContext) => DocLevel | null;
  /** Tiene vigencia: se pide fecha de vencimiento. */
  expires?: boolean;
  /** Segundo código, además del número. */
  code?: string;
  /** Se recibe después de entregar: no frena la entrega. */
  after?: boolean;
};

const defs = {
  factura: {
    label: "Factura electrónica", group: "venta", code: "CUFE", level: (c) => (c.invoicing ? "obligatorio" : "verificar"),
    who: "La emite usted con su programa de facturación autorizado por la DIAN.", why: "Se expide al hacer la venta, aunque sea a crédito. Anote aquí el número y el CUFE.",
    source: "https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_15975_2026.htm",
  },
  contrato: { label: "Contrato de compraventa firmado", group: "venta", level: () => "recomendado", who: "Lo firman vendedor y comprador.", why: "Deja por escrito precio, forma de pago y estado de los animales. Puede partir del documento que genera esta venta." },
  traspaso: { label: "Traspaso del registro genealógico", group: "venta", level: (c) => (c.registered ? "verificar" : null), who: "Lo tramita usted ante la asociación de la raza.", why: "Hay animales con registro: confirme con la asociación los requisitos para pasarlo al comprador." },
  cert_retencion: { label: "Certificado de retención", group: "venta", after: true, level: (c) => (c.withheld ? "verificar" : null), who: "Lo entrega el comprador.", why: "Con él descuenta en su declaración lo que le retuvieron." },
  din: { label: "Identificación individual (DIN)", group: "sanidad", level: (c) => (c.live ? "verificar" : null), who: "Se registra ante el ICA.", why: "La exigencia entra por etapas. Un animal que ya deba tener DIN y no lo tenga no recibe guía de movilización.", source: "https://www.identigan.com/blog/resolucion-000219-2026-identificacion-obligatoria-bovinos-colombia" },
  aftosa: { label: "Vacunación contra aftosa al día", group: "sanidad", expires: true, level: (c) => (c.live ? "verificar" : null), who: "Consta en el registro de vacunación del predio.", why: "El ICA la revisa según el ciclo vigente y la zona de origen y destino." },
  brucelosis: { label: "Brucelosis: vacunación o prueba", group: "sanidad", expires: true, level: (c) => (c.live ? "verificar" : null), who: "Médico veterinario o laboratorio autorizado.", why: "Lo que piden cambia según sexo, edad y destino. Confírmelo en la oficina local del ICA." },
  tuberculosis: { label: "Prueba de tuberculosis", group: "sanidad", expires: true, level: (c) => (c.live ? "recomendado" : null), who: "Médico veterinario autorizado.", why: "Se usa en ganado de alto valor, ferias y hatos certificados." },
  asi: { label: "Autorización sanitaria y de inocuidad (ASI)", group: "sanidad", expires: true, level: (c) => (c.live && c.purpose === "sacrificio" ? "obligatorio" : null), who: "La expide el ICA al predio de origen.", why: "El predio la necesita cuando los animales van a planta de beneficio.", source: ICA },
  centro_ica: { label: "Registro ICA del centro de producción", group: "sanidad", level: (c) => (c.genetic ? "verificar" : null), who: "Lo tiene el centro que produjo el semen o los embriones.", why: "La Resolución ICA 2820 de 2001 pide que el productor esté registrado. Confirme con el ICA que siga vigente.", source: "https://fenavi.org/wp-content/uploads/2018/04/RESOLUCION-2820-DE-2001-1.pdf" },
  cert_genetico: { label: "Certificado sanitario del semen o embrión", group: "sanidad", level: (c) => (c.genetic ? "verificar" : null), who: "Lo firma el veterinario del centro de producción.", why: "Identifica donante, fecha de colecta y lote de las pajillas o embriones entregados." },
  gsmi: { label: "Guía sanitaria de movilización (GSMI)", group: "movilizacion", expires: true, level: (c) => (c.live ? "obligatorio" : null), who: "La expide el ICA.", why: "Una por especie, origen, destino y vehículo. Acompaña a los animales todo el viaje. Si el viaje no se hace, se anula antes de que venza.", source: ICA },
  bono_venta: { label: "Bono de venta", group: "movilizacion", level: (c) => (c.live ? "obligatorio" : null), who: "Lo expide el gremio ganadero de su zona o la alcaldía.", why: "Es obligatorio en toda venta de ganado y prueba de quién es el animal.", source: D3149 },
  guia_transporte: { label: "Guía de transporte ganadero", group: "movilizacion", level: (c) => (c.live ? "obligatorio" : null), who: "La expide el gremio ganadero de su zona o la alcaldía.", why: "Se necesita para mover ganado por carretera, junto con la GSMI y el bono de venta.", source: D3149 },
  manifiesto: { label: "Manifiesto de carga", group: "movilizacion", level: (c) => (c.live ? "verificar" : null), who: "Lo expide la empresa de transporte.", why: "Aplica cuando lleva los animales una empresa de carga.", source: D3149 },
} satisfies Record<string, Def>;

export type DocKind = keyof typeof defs;
export const saleDocs = defs as Record<DocKind, Def>;
export const docKinds = Object.keys(defs) as [DocKind, ...DocKind[]];

export type DocRow = { kind: DocKind; status: "listo" | "no_aplica"; expiresOn: string | null };

export function docsFor(c: DocContext) {
  const live = c.types.some(isLive);
  const genetic = c.types.some((t) => !isLive(t));
  return docKinds.flatMap((kind) => {
    const level = saleDocs[kind].level({ ...c, live, genetic });
    return level ? [{ ...saleDocs[kind], kind, level }] : [];
  });
}
/** Obligatorios que faltan, o que no estaban vigentes en la fecha `asOf` (vacía: no se revisa la vigencia). */
export function missingDocs(c: DocContext, have: DocRow[], transport: Transport, asOf: string) {
  const out: string[] = [];
  for (const d of docsFor(c)) {
    if (d.level !== "obligatorio" || d.after) continue;
    const h = have.find((x) => x.kind === d.kind);
    if (!h) out.push(d.label);
    else if (h.status === "listo" && h.expiresOn && h.expiresOn < asOf) out.push(`${d.label} (vencida)`);
  }
  if (c.types.some(isLive) && !transport.originRspp) out.push("Registro sanitario del predio de origen");
  return out;
}

/** «Toro 1», «Pajilla × 10» o «Toro 1 y 3 más». */
export function itemsLabel(items: { quantity: number; animal: { name: string } }[]) {
  if (!items.length) return "Sin productos";
  const [a, ...rest] = items;
  return `${a.animal.name}${a.quantity > 1 ? ` × ${a.quantity}` : ""}${rest.length ? ` y ${rest.length} más` : ""}`;
}
export const saleNumber = (n: number) => `V-${String(n).padStart(4, "0")}`;
