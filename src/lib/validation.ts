/**
 * Esquemas de validación (Zod) compartidos por el CRM, la API y los formularios públicos.
 * Toda entrada externa se valida aquí antes de tocar la base de datos.
 */
import { clientStageKeys } from "./client-stages";
import { expenseKeys } from "./expenses";
import { z } from "zod";
import { docKinds, purposes, type Purpose } from "./sale-docs";
import { todayBogota } from "./format";
import { normalizeEid } from "./devices/parse";
import { donorPurposes, goalKeys, serviceKeys, type DonorPurpose } from "./offer";
import { rancherStatusKeys } from "./ranchers";
import { ancestorKeys, evalRows, evalTraits, type EvalKey, type EvalRow, type Registry } from "./registry";

// Mensajes de validación en español.
z.config(z.locales.es());

export const text = (max: number) => z.string().trim().max(max);
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
export const optNumber = z.preprocess(
  (v) => (v === "" || v == null ? null : typeof v === "string" ? Number(v.replace(/[^\d.-]/g, "")) : v),
  z.number().finite().nullable(),
);
export const optInt = z.preprocess(
  (v) => (v === "" || v == null ? null : Number(v)),
  z.number().int().min(0).max(1_000_000).nullable(),
);
export const optDate = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)").nullable(),
);
const bool = z.preprocess((v) => v === true || v === "on" || v === "true" || v === "1", z.boolean());
const photoUrl = z
  .string()
  .trim()
  .refine((v) => v.startsWith("/uploads/") || /^https:\/\//.test(v), "Use una URL https o una imagen subida");
const videoUrl = z
  .string()
  .trim()
  .refine((v) => /^\/uploads\/[0-9a-f-]{36}\.(mp4|webm|mov)$/.test(v) || /^https:\/\//.test(v), "Use un video subido o una URL https");

export const depSchema = z
  .object({
    pesoNacer: optNumber,
    pesoDestete: optNumber,
    peso18m: optNumber,
    circunferenciaEscrotal: optNumber,
    leche: optNumber,
    areaOjoLomo: optNumber,
    precision: optNumber,
  })
  .partial()
  .transform((o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)) as Record<string, number>);

/** Quita textos vacíos, «no» implícitos y grupos sin datos para guardar solo lo diligenciado. */
function compact(v: unknown): unknown {
  if (Array.isArray(v)) {
    const arr = v.map(compact).filter((x) => x !== undefined);
    return arr.length ? arr : undefined;
  }
  if (v && typeof v === "object") {
    const e = Object.entries(v).map(([k, x]) => [k, compact(x)] as const).filter(([, x]) => x !== undefined);
    return e.length ? Object.fromEntries(e) : undefined;
  }
  return v === "" || v == null || v === false ? undefined : v;
}
export const short = (max: number) => z.string().trim().max(max).nullish();
const flag = z.boolean().nullish();
const ancestor = z.object({ name: short(120), number: short(30), registration: short(40) });
const evalKeys = Object.keys(evalTraits) as [EvalKey, ...EvalKey[]];
const evalRowKeys = Object.keys(evalRows) as [EvalRow, ...EvalRow[]];

/** Certificado de registro. El formulario del CRM lo envía como JSON en un solo campo. */
export const registrySchema = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v ?? {};
    try {
      return JSON.parse(v || "{}");
    } catch {
      return v;
    }
  },
  z
    .object({
      code: short(12), animalType: short(12), number: short(30), numberPlace: short(60), registeredOn: optDate.optional(),
      breeder: short(240), owner: short(240), brandImage: z.union([photoUrl, z.literal("")]).nullish(), brandPlace: short(60),
      dairyControl: flag, genotyped: flag, filiated: flag, a2a2: flag, genomic: flag, offspring: short(12),
      genotypeLab: short(80), genotypedOn: optDate.optional(), genomicLab: short(80), genomicOn: optDate.optional(),
      sireNumber: short(30), damNumber: short(30),
      ancestors: z.partialRecord(z.enum(ancestorKeys), ancestor).nullish(),
      evaluation: z.partialRecord(z.enum(evalKeys), z.partialRecord(z.enum(evalRowKeys), short(20))).nullish(),
      igt: short(20),
      shows: z.array(z.object({ date: optDate.optional(), name: short(120), city: short(80), competition: short(120), place: short(60) })).max(40).nullish(),
    })
    .transform((o) => (compact(o) ?? {}) as Registry),
);

export const animalInput = z.object({
  name: text(120).min(2, "Nombre requerido"),
  slug: optText(90),
  registration: optText(40),
  traceId: optText(40),
  eid: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? normalizeEid(v) : null))
    .refine((v) => v == null || /^\d{15}$/.test(v), "El chip debe tener 15 dígitos (ISO 11784)"),
  breedId: z.string().uuid("Seleccione una raza"),
  sex: z.enum(["macho", "hembra"]),
  category: z.enum(["toro", "vaca", "novilla", "novillo", "ternero", "ternera", "donadora"]),
  productType: z.enum(["ejemplar", "embrion", "pajilla", "prenez"]).default("ejemplar"),
  status: z.enum(["disponible", "reservado", "vendido", "no_disponible"]).default("disponible"),
  birthDate: optDate,
  color: optText(60),
  weightKg: optNumber.pipe(z.number().min(0).max(2000).nullable()),
  sireName: optText(120),
  sireRegistration: optText(40),
  damName: optText(120),
  damRegistration: optText(40),
  asocebu: registrySchema.default({}),
  dep: depSchema.default({}),
  priceCop: optNumber.pipe(z.number().int().min(0).max(1e13).nullable()),
  units: optInt,
  location: optText(120),
  description: optText(4000),
  photos: z.array(photoUrl).max(12).default([]),
  videos: z.array(videoUrl).max(6).default([]),
  published: bool.default(true),
  featured: bool.default(false),
});
export type AnimalInput = z.infer<typeof animalInput>;

export const breedInput = z.object({
  name: text(80).min(2),
  slug: optText(80),
  origin: optText(120),
  aptitude: z.enum(["carne", "leche", "doble_proposito"]),
  summary: optText(300),
  description: optText(4000),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#c8a15a"),
  imageUrl: photoUrl.optional().nullable().or(z.literal("").transform(() => null)),
  featured: bool.default(false),
  sortOrder: optInt.transform((v) => v ?? 0),
});

const phone = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+\d\s()-]*$/, "Teléfono inválido")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(160)
  .email("Correo inválido");

/** Porcentaje 0–30 con hasta 2 decimales, aceptando coma decimal. Se guarda en puntos básicos. */
const pct = z.preprocess(
  (v) => (v === "" || v == null ? undefined : typeof v === "string" ? Number(v.replace(",", ".")) : v),
  z.number({ error: "Porcentaje inválido" }).min(0, "Mínimo 0 %").max(30, "Máximo 30 %"),
);
export const toBps = (pctValue: number) => Math.round(pctValue * 100);

export const clientInput = z.object({
  type: z.enum(["persona", "empresa"]).default("persona"),
  fullName: text(160).min(2, "Nombre requerido"),
  docType: z.enum(["CC", "NIT", "CE", "PAS", "OTRO"]).optional().nullable().or(z.literal("").transform(() => null)),
  docNumber: optText(30),
  email: email.optional().nullable().or(z.literal("").transform(() => null)),
  phone,
  city: optText(80),
  department: optText(80),
  country: text(60).default("Colombia"),
  farmName: optText(120),
  interests: z.array(text(60)).max(20).default([]),
  status: z.enum(clientStageKeys).default("prospecto"),
  source: z.enum(["web", "feria", "subasta", "referido", "redes", "otro"]).default("otro"),
  notes: optText(4000),
  dataConsent: bool.default(false),
  agentId: z.string().uuid().optional().nullable().or(z.literal("").transform(() => null)),
});
export type ClientInput = z.infer<typeof clientInput>;

/** Pesos escritos como la gente los escribe: 1.500.000, $ 1500000. Sin decimales. */
export const pesos = z.preprocess(
  (v) => (typeof v === "string" ? (v.replace(/[$\s.,]/g, "") === "" ? null : /^\d+$/.test(v.replace(/[$\s.,]/g, "")) ? Number(v.replace(/[$\s.,]/g, "")) : NaN) : v),
  z.number("Escriba solo números").int().min(0).max(1e13).nullable(),
);
const jsonField = (v: unknown) => {
  if (typeof v !== "string") return v;
  try { return v ? JSON.parse(v) : undefined; } catch { return v; }
};
const zeroPesos = pesos.optional().transform((v) => v ?? 0);
const bpsField = z.number().int().min(0).max(10_000);
const saleStatus = z.enum(["cotizada", "reservada", "pagada", "entregada", "cancelada"]);

const saleItems = z.preprocess(
  jsonField,
  z
    .array(
      z.object({
        animalId: z.string().uuid("Seleccione el animal o producto"),
        quantity: optInt.optional().transform((v) => v ?? 1).pipe(z.number().int().min(1, "Mínimo 1")),
        priceCop: pesos.pipe(z.number("Escriba el precio")),
        ivaKind: z.enum(["exento", "excluido", "gravado"]).optional(),
        ivaBps: bpsField.optional(),
      }),
      "Agregue al menos un animal o producto",
    )
    .min(1, "Agregue al menos un animal o producto")
    .max(200, "Máximo 200 por venta"),
);

export const saleInput = z.preprocess(
  (v) => {
    // La API acepta también un solo producto con animalId, quantity y priceCop.
    if (!v || typeof v !== "object") return v;
    const { animalId, quantity, priceCop, ...rest } = v as Record<string, unknown>;
    return rest.items === undefined && animalId !== undefined ? { ...rest, items: [{ animalId, quantity, priceCop }] } : rest;
  },
  z.object({
    clientId: z.string("Seleccione un cliente").uuid("Seleccione un cliente"),
    items: saleItems,
    discountCop: zeroPesos,
    freightCop: zeroPesos,
    /** Tarifas de retención de esta venta. Si no se envían, se usan las de Configuración. */
    tax: z.preprocess(
      jsonField,
      z.object({ rete: z.boolean(), reteAgroBps: bpsField, reteComprasBps: bpsField, reteIva: z.boolean(), reteIvaBps: bpsField, reteIcaMil: z.number().min(0).max(100) }).partial().optional(),
    ),
    status: saleStatus.optional(),
    saleDate: optDate.transform((v) => v ?? todayBogota()),
    validUntil: optDate.optional(),
    dueDate: optDate.optional(),
    paymentMethod: optText(60),
    notes: optText(2000),
    /** Comisionista. Si no se envía, se usa el que trajo al cliente; "" o null = sin comisión. */
    agentId: z.string().uuid().optional().nullable().or(z.literal("").transform(() => null)),
    /** % de comisión para esta venta (p. ej. 3 o 2,5). Si no se envía, el % del comisionista. */
    commissionPct: pct.optional(),
  }),
);

const dayNotFuture = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elija la fecha").refine((v) => v <= todayBogota(), "La fecha del pago no puede ser futura");
export const saleStatusInput = z.object({ id: z.string().uuid(), status: saleStatus, date: dayNotFuture.optional().transform((v) => v ?? todayBogota()), method: optText(60), reference: optText(120) });
export const paymentInput = z.object({
  saleId: z.string().uuid(),
  date: dayNotFuture,
  amountCop: pesos.pipe(z.number("Escriba el valor").min(1, "Escriba el valor")),
  method: optText(60),
  reference: optText(120),
});
export const documentInput = z
  .object({
    saleId: z.string().uuid(),
    kind: z.enum(docKinds),
    status: z.enum(["listo", "no_aplica"]).default("listo"),
    number: optText(80),
    code: optText(120),
    issuer: optText(120),
    issuedOn: optDate,
    expiresOn: optDate,
    url: z.preprocess((v) => (v === "" || v == null ? null : v), z.url({ protocol: /^https$/, error: "El enlace debe empezar por https://" }).max(500).nullable()),
    notes: optText(500),
  })
  .refine((d) => d.status === "no_aplica" || d.number, { path: ["number"], message: "Escriba el número del documento" })
  .refine((d) => d.status === "listo" || d.notes, { path: ["notes"], message: "Anote por qué no aplica" })
  .refine((d) => !d.issuedOn || !d.expiresOn || d.expiresOn >= d.issuedOn, { path: ["expiresOn"], message: "Vence antes de expedirse: revise las fechas" });
export const transportInput = z.object({
  saleId: z.string().uuid(),
  date: optDate,
  purpose: z.preprocess((v) => (v === "" ? null : v), z.enum(Object.keys(purposes) as [Purpose, ...Purpose[]]).nullish()),
  plate: optText(12).transform((v) => v?.toUpperCase() ?? null),
  company: optText(120), driver: optText(120), driverDoc: optText(30), driverPhone: optText(30),
  originFarm: optText(120), originRspp: optText(60), originPlace: optText(120), destFarm: optText(120), destRspp: optText(60), destPlace: optText(120), notes: optText(500),
});

export const expenseInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elija la fecha").refine((v) => v <= todayBogota(), "La fecha no puede ser futura"),
  category: z.enum(expenseKeys, "Elija una categoría"),
  description: optText(200),
  amountCop: pesos.refine((v): v is number => v != null && v > 0, "Escriba el valor"),
});
export const costsInput = z.array(z.object({ animalId: z.string().uuid(), costCop: pesos })).max(2000);

const activityFields = z.object({
  type: z.enum(["llamada", "whatsapp", "email", "visita", "reunion", "nota", "tarea"]),
  summary: text(2000).min(2, "Escriba qué se hizo"),
  nextStep: optText(200),
  nextFollowUp: optDate,
});
const taskHasDate = (d: { type: string; nextFollowUp: string | null }) => d.type !== "tarea" || d.nextFollowUp !== null;
const needsDate = { path: ["nextFollowUp"], message: "Elija para cuándo es la tarea" };
/** Actividad con un cliente. Con `stage`, además lo cambia de etapa; con `quotes`, le prepara esas cotizaciones. */
export const interactionInput = z
  .preprocess(
    (v) => {
      if (!v || typeof v !== "object") return v;
      const o = v as Record<string, unknown>;
      const quotes = jsonField(o.quotes);
      // Con cotizaciones, contar qué se hizo es opcional.
      const n = Array.isArray(quotes) ? quotes.length : 0;
      const summary = n && !String(o.summary ?? "").trim() ? (n === 1 ? "Se preparó una cotización." : `Se prepararon ${n} cotizaciones.`) : o.summary;
      return { ...o, quotes, summary };
    },
    activityFields.extend({
      clientId: z.string().uuid(),
      stage: z.enum(clientStageKeys).optional(),
      quotes: z.array(z.object({ items: saleItems, discountCop: zeroPesos, notes: optText(2000) })).max(10, "Máximo 10 cotizaciones a la vez").optional(),
      validUntil: optDate.optional(),
    }),
  )
  .refine(taskHasDate, needsDate);
export const interactionEdit = activityFields.refine(taskHasDate, needsDate);

export const inquiryInput = z.object({
  name: text(120).min(2, "Escriba su nombre"),
  email,
  phone,
  city: optText(80),
  country: optText(60),
  company: optText(120),
  service: z.enum(serviceKeys).optional().nullable().or(z.literal("").transform(() => null)),
  message: text(2000).min(5, "Cuéntenos qué busca"),
  animalId: z.string().uuid().optional().nullable().or(z.literal("").transform(() => null)),
  dataConsent: bool.refine((v) => v, "Debe autorizar el tratamiento de datos"),
  /** Campo trampa anti-bots: debe llegar vacío. */
  website: z.string().max(0).optional().or(z.literal("")),
});

/** Consulta que anota el equipo: alguien que llamó, escribió o visitó la finca. */
export const manualInquiryInput = inquiryInput.omit({ animalId: true, website: true, email: true, dataConsent: true }).extend({
  email: email.nullable().or(z.literal("").transform(() => null)),
  message: text(2000).min(2, "Escriba qué necesita"),
  status: z.enum(["nueva", "en_gestion", "descartada"]).catch("nueva"),
  dataConsent: bool.default(false),
}).refine((d) => d.email || d.phone, { path: ["phone"], error: "Escriba un teléfono o un correo" });

/** Ganadero del directorio. */
export const rancherInput = z.object({
  fullName: text(160).min(2, "Escriba el nombre"),
  docNumber: z.string().trim().transform((v) => v.replace(/[\s.]/g, "")).pipe(z.string().max(30)).transform((v) => v || null).nullish(),
  phone,
  email: email.nullish().or(z.literal("").transform(() => null)),
  department: text(80).min(2, "Escriba el departamento"),
  municipality: text(80).min(2, "Escriba el municipio"),
  vereda: optText(120),
  animals: optInt.transform((v) => v ?? 0),
  status: z.enum(rancherStatusKeys).default("sin_contactar"),
  notes: optText(4000),
});

/** Donadora que ofrece otra finca desde /donadoras/ofrecer. */
export const donorInput = inquiryInput.omit({ animalId: true, service: true, message: true }).extend({
  phone: phone.refine((v) => (v ?? "").replace(/\D/g, "").length >= 7, "Escriba un celular para contactarle"),
  message: optText(2000),
  animalName: text(120).min(2, "Escriba el nombre o número de la donadora"),
  breedId: z.union([z.string().uuid(), z.literal("otra")], { error: "Elija la raza" }),
  otherBreed: optText(60),
  goal: z.enum(goalKeys, { error: "Elija una opción" }),
  purpose: z.enum(Object.keys(donorPurposes) as [DonorPurpose, ...DonorPurpose[]], { error: "Elija una opción" }),
  registration: optText(40),
  number: optText(30),
  birthDate: optDate,
}).refine((d) => d.breedId !== "otra" || d.otherBreed, { path: ["otherBreed"], error: "Escriba la raza" });

export const AGENT_CODE = /^[a-z0-9](?:[a-z0-9-]{1,22}[a-z0-9])$/;
export const agentInput = z.object({
  fullName: text(120).min(3, "Nombre requerido"),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(AGENT_CODE, "Use de 3 a 24 letras minúsculas, números o guiones (sin tildes ni espacios)"),
  docType: z.enum(["CC", "NIT", "CE", "PAS", "OTRO"]).optional().nullable().or(z.literal("").transform(() => null)),
  docNumber: optText(30),
  phone,
  email: email.optional().nullable().or(z.literal("").transform(() => null)),
  city: optText(80),
  commissionPct: pct.default(3),
  payoutInfo: optText(300),
  notes: optText(2000),
  active: bool.default(false),
  dataConsent: bool.refine((v) => v, "Debe contar con la autorización de tratamiento de datos"),
});

export const API_SCOPES = [
  "breeds:read",
  "animals:read",
  "animals:write",
  "clients:read",
  "clients:write",
  "sales:read",
  "sales:write",
  "inquiries:read",
  "analytics:read",
  "readings:read",
  "readings:write",
  "agents:read",
  "commissions:read",
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const apiKeyInput = z.object({
  name: text(80).min(2),
  scopes: z.array(z.enum(API_SCOPES)).min(1, "Seleccione al menos un permiso"),
  expiresInDays: optInt,
});

export const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const trackInput = z.object({
  type: z.enum(["page_view", "animal_view", "breed_view", "cta_click", "install", "page_leave"]),
  path: z.string().max(300).startsWith("/"),
  entityId: z.string().max(80).optional().nullable(),
  referrer: z.string().max(500).optional().nullable(),
  utmSource: z.string().max(80).optional().nullable(),
  utmMedium: z.string().max(80).optional().nullable(),
  utmCampaign: z.string().max(80).optional().nullable(),
  standalone: z.boolean().optional(),
  durationMs: z.number().int().min(0).max(86_400_000).optional().nullable(),
});

/** Convierte FormData (con campos dep.* y photos[]) en objeto plano para Zod. */
export function formToObject(fd: FormData) {
  const out: Record<string, unknown> = {};
  const dep: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    if (k.startsWith("$ACTION")) continue;
    if (k.startsWith("dep.")) dep[k.slice(4)] = v;
    else if (k === "photos" || k === "videos" || k === "interests" || k === "scopes") {
      const arr = (out[k] as string[]) ?? [];
      for (const part of v.split(/\n|,/).map((s) => s.trim()).filter(Boolean)) arr.push(part);
      out[k] = arr;
    } else out[k] = v;
  }
  if (Object.keys(dep).length) out.dep = dep;
  return out;
}

export function zodErrors(e: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of e.issues) {
    const key = issue.path.join(".");
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

export const DEVICE_KINDS = ["rfid", "barcode", "scale", "nfc"] as const;
export const DEVICE_TRANSPORTS = ["ble", "bt_serial", "usb_serial", "hid", "camera", "nfc", "api"] as const;

export const deviceInput = z.object({
  name: text(80).min(2, "Póngale un nombre al dispositivo"),
  kind: z.enum(DEVICE_KINDS),
  transport: z.enum(DEVICE_TRANSPORTS),
  profile: text(40).default("generic"),
  config: z.record(z.string().max(40), z.union([z.string().max(120), z.number(), z.boolean()])).default({}),
});
export type DeviceInput = z.infer<typeof deviceInput>;

export const readingInput = z.object({
  value: text(200).min(1),
  raw: z.string().max(500).optional().nullable(),
  kind: z.enum(["eid", "barcode", "weight", "text"]).optional(),
  deviceId: z.string().uuid().optional().nullable(),
});
