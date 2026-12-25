/** Servicios de la empresa y opciones de los formularios públicos. Edite aquí los textos de /servicios. */
import type { SitePhotoKey } from "./site-photos";

export const serviceOptions = {
  central: "Central de donadoras",
  opu: "Aspiración folicular (OPU)",
  pive: "Embriones in vitro (PIVE)",
  te: "Transferencia de embriones",
  congelacion: "Congelación y almacenamiento",
  compra: "Comprar o vender genética",
  exportacion: "Exportación",
  asesoria: "Asesoría genética",
} as const;
export type ServiceKey = keyof typeof serviceOptions;
export const serviceKeys = Object.keys(serviceOptions) as [ServiceKey, ...ServiceKey[]];
export const isService = (v: unknown): v is ServiceKey => typeof v === "string" && v in serviceOptions;

export const services: { key: ServiceKey; photo: SitePhotoKey; title: string; lead: string; items: [string, string][]; cta: string }[] = [
  {
    key: "central", photo: "ejemplares", title: "Central de donadoras",
    lead: "Un lugar dedicado a las hembras que más valen de su hato.",
    items: [
      ["Alojamiento", "Potreros y manejo separados para cada donadora."],
      ["Nutrición y sanidad", "Condición corporal y salud al día antes de cada trabajo."],
      ["Programación", "Fechas de aspiración según el estado de cada hembra."],
    ],
    cta: "Llevar mi donadora",
  },
  {
    key: "pive", photo: "evaluacion", title: "Laboratorio propio",
    lead: "Del ovocito al embrión, y del embrión a la receptora.",
    items: [
      ["Aspiración folicular (OPU)", "Se recogen los ovocitos de la donadora, sin cirugía."],
      ["Embriones in vitro (PIVE)", "Se fecundan y cultivan con el toro que usted elija."],
      ["Transferencia (TE)", "El embrión se implanta en una receptora preparada."],
      ["Congelación y almacenamiento", "Se guardan en nitrógeno líquido hasta que los necesite."],
    ],
    cta: "Producir embriones",
  },
  {
    key: "exportacion", photo: "hero", title: "Comercialización y exportación",
    lead: "Su genética, donde la están buscando.",
    items: [
      ["Compra y venta", "Ejemplares, embriones, pajillas y preñeces con su registro."],
      ["Requisitos sanitarios", "Acompañamiento con los documentos que pide cada destino."],
      ["Logística", "Coordinación del transporte hasta la entrega."],
    ],
    cta: "Quiero exportar o importar",
  },
  {
    key: "asesoria", photo: "entrega", title: "Asesoría genética",
    lead: "Primero su finca y su meta. Después, los animales.",
    items: [
      ["Diagnóstico", "Clima, pastos, sistema de producción y mercado."],
      ["Plan de cruces", "Qué razas y reproductores usar, y en qué orden."],
      ["Seguimiento", "Revisar resultados y ajustar el programa."],
    ],
    cta: "Pedir asesoría",
  },
];

/** Metas de producción del catálogo guiado (coinciden con la aptitud de cada raza). */
export const goals = {
  leche: { label: "Leche", text: "Hembras para producir más leche en clima cálido.", photo: "razas" },
  carne: { label: "Carne", text: "Peso, rusticidad y crías pesadas al destete.", photo: "catalogo" },
  doble_proposito: { label: "Doble propósito", text: "Leche y carne en un mismo hato.", photo: "preneces" },
} as const satisfies Record<string, { label: string; text: string; photo: SitePhotoKey }>;
export type Goal = keyof typeof goals;
export const goalKeys = Object.keys(goals) as [Goal, ...Goal[]];

export const donorPurposes = {
  embriones: "Producir y vender sus embriones",
  venta: "Vender la donadora",
  asesoria: "Todavía no sé, quiero orientación",
} as const;
export type DonorPurpose = keyof typeof donorPurposes;

/** Datos de una donadora ofrecida por otra finca (columna `details` de la consulta). */
export type DonorOffer = {
  animalName: string;
  breedId?: string | null;
  breedName: string;
  goal: Goal;
  purpose: DonorPurpose;
  registration?: string | null;
  number?: string | null;
  birthDate?: string | null;
};

export const inquiryKinds = { contacto: "Contacto", donadora: "Ofrece donadora" } as const;
export type InquiryKind = keyof typeof inquiryKinds;

/** Sugerencias del campo país (se puede escribir cualquiera). */
export const countrySuggestions = ["Colombia", "Venezuela", "Ecuador", "Panamá", "Costa Rica", "Nicaragua", "Honduras", "El Salvador", "Guatemala", "México", "República Dominicana", "Perú", "Bolivia", "Paraguay", "Brasil", "Argentina", "Estados Unidos"];
