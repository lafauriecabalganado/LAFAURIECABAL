/**
 * Esquema de datos — LAFAURIE CABAL Genética Bovina.
 * PostgreSQL (PGlite en desarrollo, PostgreSQL gestionado en producción).
 */
import type { ExpenseCategory } from "../lib/expenses";
import type { EventKind, ExamResult } from "../lib/herd";
import type { JobKind, JobStatus, LotKind, MoveReason, TransferResult } from "../lib/lab";
import type { DonorOffer, InquiryKind, ServiceKey } from "../lib/offer";
import type { Farm, RancherStatus } from "../lib/ranchers";
import type { Registry } from "../lib/registry";
import type { DocKind, Transport } from "../lib/sale-docs";
import type { IvaKind, SaleTax } from "../lib/tax";
import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  serial,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ─────────────────────────── Autenticación (Better Auth) ─────────────────────────── */

export const roleEnum = pgEnum("role", ["admin", "vendedor", "lector"]);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: roleEnum("role").notNull().default("lector"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ─────────────────────────────────── Genética ─────────────────────────────────── */

export const aptitudeEnum = pgEnum("aptitude", ["carne", "leche", "doble_proposito"]);

export const breeds = pgTable("breeds", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  origin: text("origin"),
  aptitude: aptitudeEnum("aptitude").notNull().default("carne"),
  summary: text("summary"),
  description: text("description"),
  /** Color de acento para la identidad visual de la raza (hex). */
  accent: text("accent").notNull().default("#c8a15a"),
  imageUrl: text("image_url"),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const sexEnum = pgEnum("sex", ["macho", "hembra"]);
export const productTypeEnum = pgEnum("product_type", [
  "ejemplar",
  "embrion",
  "pajilla",
  "prenez",
]);
export const categoryEnum = pgEnum("category", [
  "toro",
  "vaca",
  "novilla",
  "novillo",
  "ternero",
  "ternera",
  "donadora",
]);
export const animalStatusEnum = pgEnum("animal_status", [
  "disponible",
  "reservado",
  "vendido",
  "no_disponible",
]);

/**
 * DEP (Diferencias Esperadas de Progenie) y otros índices genéticos.
 * Se guardan como JSON para permitir distintos programas de evaluación por raza.
 */
export type Dep = {
  pesoNacer?: number; // kg
  pesoDestete?: number; // kg
  peso18m?: number; // kg
  circunferenciaEscrotal?: number; // cm
  leche?: number; // kg
  areaOjoLomo?: number; // cm²
  precision?: number; // 0–1
};

export const animals = pgTable(
  "animals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    /** Número de registro genealógico (p. ej., Asocebú). */
    registration: text("registration"),
    /** Identificación de trazabilidad (ICA / SINIGAN). */
    traceId: text("trace_id"),
    /** Chip electrónico (EID, ISO 11784/11785): 15 dígitos, país + número nacional. */
    eid: text("eid"),
    breedId: uuid("breed_id")
      .notNull()
      .references(() => breeds.id, { onDelete: "restrict" }),
    sex: sexEnum("sex").notNull(),
    category: categoryEnum("category").notNull(),
    productType: productTypeEnum("product_type").notNull().default("ejemplar"),
    status: animalStatusEnum("status").notNull().default("disponible"),
    birthDate: date("birth_date"),
    color: text("color"),
    weightKg: numeric("weight_kg", { precision: 7, scale: 1 }),
    sireName: text("sire_name"),
    sireRegistration: text("sire_registration"),
    damName: text("dam_name"),
    damRegistration: text("dam_registration"),
    /** Datos del certificado de registro genealógico (Asocebú). */
    asocebu: jsonb("asocebu").$type<Registry>().notNull().default({}),
    dep: jsonb("dep").$type<Dep>().notNull().default({}),
    /** Precio en pesos colombianos (entero, sin decimales). Nulo = "consultar". */
    priceCop: bigint("price_cop", { mode: "number" }),
    /** Unidades disponibles (pajillas / embriones). */
    units: integer("units"),
    location: text("location"),
    description: text("description"),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    /** Videos del ejemplar (MP4, WebM o MOV subidos, o URL https). */
    videos: jsonb("videos").$type<string[]>().notNull().default([]),
    published: boolean("published").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("animals_breed_idx").on(t.breedId),
    index("animals_status_idx").on(t.status),
    uniqueIndex("animals_registration_uq")
      .on(t.registration)
      .where(sql`${t.registration} is not null`),
    uniqueIndex("animals_eid_uq").on(t.eid).where(sql`${t.eid} is not null`),
  ],
);

/* ───────────────────────────────────── CRM ───────────────────────────────────── */

export const clientTypeEnum = pgEnum("client_type", ["persona", "empresa"]);
export const docTypeEnum = pgEnum("doc_type", ["CC", "NIT", "CE", "PAS", "OTRO"]);

/* ─────────────────────────────── Comisionistas (referidos) ─────────────────────────────── */

/** Personas externas que venden con un link propio y ganan comisión por cada venta referida. */
export const agents = pgTable(
  "agents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Código público del link: /r/<code>. Minúsculas, números y guiones. */
    code: text("code").notNull().unique(),
    fullName: text("full_name").notNull(),
    docType: docTypeEnum("doc_type"),
    docNumber: text("doc_number"),
    phone: text("phone"),
    email: text("email"),
    city: text("city"),
    /** Comisión en puntos básicos: 300 = 3,00 %. */
    commissionBps: integer("commission_bps").notNull().default(300),
    /** Cómo se le paga (Nequi, Daviplata, banco…). */
    payoutInfo: text("payout_info"),
    notes: text("notes"),
    active: boolean("active").notNull().default(true),
    /** SHA-256 del token del panel privado del comisionista. El token en claro nunca se guarda. */
    portalTokenHash: text("portal_token_hash").unique(),
    portalTokenAt: timestamp("portal_token_at", { withTimezone: true }),
    dataConsent: boolean("data_consent").notNull().default(false),
    dataConsentAt: timestamp("data_consent_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("agents_doc_uq")
      .on(t.docType, t.docNumber)
      .where(sql`${t.docNumber} is not null`),
  ],
);
export const clientStatusEnum = pgEnum("client_status", [
  "prospecto",
  "contactado",
  "negociacion",
  "activo",
  "inactivo",
]);
export const clientSourceEnum = pgEnum("client_source", [
  "web",
  "feria",
  "subasta",
  "referido",
  "redes",
  "otro",
]);

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: clientTypeEnum("type").notNull().default("persona"),
    fullName: text("full_name").notNull(),
    docType: docTypeEnum("doc_type"),
    docNumber: text("doc_number"),
    email: text("email"),
    phone: text("phone"),
    city: text("city"),
    department: text("department"),
    country: text("country").notNull().default("Colombia"),
    farmName: text("farm_name"),
    interests: jsonb("interests").$type<string[]>().notNull().default([]),
    status: clientStatusEnum("status").notNull().default("prospecto"),
    source: clientSourceEnum("source").notNull().default("otro"),
    notes: text("notes"),
    /** Autorización de tratamiento de datos (Ley 1581 de 2012). */
    dataConsent: boolean("data_consent").notNull().default(false),
    dataConsentAt: timestamp("data_consent_at", { withTimezone: true }),
    ownerId: text("owner_id").references(() => user.id, { onDelete: "set null" }),
    /** Comisionista que trajo al cliente (atribución). */
    agentId: uuid("agent_id").references(() => agents.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("clients_email_idx").on(t.email),
    index("clients_agent_idx").on(t.agentId),
    uniqueIndex("clients_doc_uq")
      .on(t.docType, t.docNumber)
      .where(sql`${t.docNumber} is not null`),
  ],
);

export const saleStatusEnum = pgEnum("sale_status", [
  "cotizada",
  "reservada",
  "pagada",
  "entregada",
  "cancelada",
]);

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Consecutivo interno (V-0001). No es el número de la factura. */
    number: serial("number").notNull().unique(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    status: saleStatusEnum("status").notNull().default("cotizada"),
    saleDate: date("sale_date").notNull().defaultNow(),
    /** Hasta cuándo vale la cotización. */
    validUntil: date("valid_until"),
    /** Fecha límite de pago cuando es a crédito. */
    dueDate: date("due_date"),
    paymentMethod: text("payment_method"),
    discountCop: bigint("discount_cop", { mode: "number" }).notNull().default(0),
    freightCop: bigint("freight_cop", { mode: "number" }).notNull().default(0),
    /** Tarifas de esta venta. Los valores calculados quedan guardados abajo. */
    tax: jsonb("tax").$type<Partial<SaleTax>>().notNull().default({}),
    /** Productos menos descuento, sin IVA ni flete. Es la base de comisiones e ingresos. */
    subtotalCop: bigint("subtotal_cop", { mode: "number" }).notNull().default(0),
    ivaCop: bigint("iva_cop", { mode: "number" }).notNull().default(0),
    /** Valor de la factura. */
    totalCop: bigint("total_cop", { mode: "number" }).notNull().default(0),
    /** Lo que descuenta el comprador por retenciones. */
    withheldCop: bigint("withheld_cop", { mode: "number" }).notNull().default(0),
    transport: jsonb("transport").$type<Transport>().notNull().default({}),
    notes: text("notes"),
    /** Comisionista que se lleva comisión por esta venta. */
    agentId: uuid("agent_id").references(() => agents.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("sales_client_idx").on(t.clientId), index("sales_agent_idx").on(t.agentId), index("sales_date_idx").on(t.saleDate)],
);

/** Animales y productos de la venta. */
export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    animalId: uuid("animal_id")
      .notNull()
      .references(() => animals.id, { onDelete: "restrict" }),
    position: integer("position").notNull().default(0),
    quantity: integer("quantity").notNull().default(1),
    priceCop: bigint("price_cop", { mode: "number" }).notNull(),
    ivaKind: text("iva_kind").$type<IvaKind>().notNull().default("exento"),
    ivaBps: integer("iva_bps").notNull().default(0),
  },
  (t) => [uniqueIndex("sale_items_uq").on(t.saleId, t.animalId), index("sale_items_animal_idx").on(t.animalId)],
);

/** Abonos y pagos recibidos. */
export const salePayments = pgTable(
  "sale_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    amountCop: bigint("amount_cop", { mode: "number" }).notNull(),
    method: text("method"),
    reference: text("reference"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sale_payments_sale_idx").on(t.saleId)],
);

/** Documentos de la venta (factura, guías, certificados). Solo sus datos: los archivos no se suben, porque el almacenamiento es público. */
export const saleDocuments = pgTable(
  "sale_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    kind: text("kind").$type<DocKind>().notNull(),
    status: text("status").$type<"listo" | "no_aplica">().notNull().default("listo"),
    number: text("number"),
    code: text("code"),
    issuer: text("issuer"),
    issuedOn: date("issued_on"),
    expiresOn: date("expires_on"),
    url: text("url"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [uniqueIndex("sale_documents_uq").on(t.saleId, t.kind)],
);

/* ─────────────────────────────────── Contabilidad ─────────────────────────────────── */

/**
 * Lo invertido en cada bovino o en cada unidad (pajilla, embrión). Va en su propia tabla para que
 * nunca viaje con los datos del bovino a la web pública ni a la API.
 */
export const animalCosts = pgTable("animal_costs", {
  animalId: uuid("animal_id")
    .primaryKey()
    .references(() => animals.id, { onDelete: "cascade" }),
  costCop: bigint("cost_cop", { mode: "number" }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Gastos de operación. La compra de ganado no va aquí: es el costo del bovino. */
export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    date: date("date").notNull(),
    category: text("category").$type<ExpenseCategory>().notNull(),
    description: text("description"),
    amountCop: bigint("amount_cop", { mode: "number" }).notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);

/**
 * proyectada: la venta está cotizada o reservada.
 * por_pagar: la venta se pagó o entregó; se le debe al comisionista.
 * pagada: ya se le pagó. anulada: la venta se canceló.
 */
export const commissionStatusEnum = pgEnum("commission_status", ["proyectada", "por_pagar", "pagada", "anulada"]);

export const commissions = pgTable(
  "commissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "restrict" }),
    saleId: uuid("sale_id")
      .notNull()
      .unique()
      .references(() => sales.id, { onDelete: "cascade" }),
    /** Valor de la venta sobre el que se calcula. */
    baseCop: bigint("base_cop", { mode: "number" }).notNull(),
    rateBps: integer("rate_bps").notNull(),
    amountCop: bigint("amount_cop", { mode: "number" }).notNull(),
    status: commissionStatusEnum("status").notNull().default("proyectada"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paymentRef: text("payment_ref"),
    paidBy: text("paid_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("commissions_agent_idx").on(t.agentId, t.status)],
);

/** Cada visita que entra por el link de un comisionista. Sin datos personales (IP anonimizada). */
export const referralClicks = pgTable(
  "referral_clicks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    animalId: uuid("animal_id").references(() => animals.id, { onDelete: "set null" }),
    ipHash: text("ip_hash"),
    device: text("device"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("referral_clicks_agent_idx").on(t.agentId, t.createdAt)],
);

export const interactionTypeEnum = pgEnum("interaction_type", [
  "llamada",
  "whatsapp",
  "email",
  "visita",
  "reunion",
  "nota",
  "tarea",
]);

export const interactions = pgTable(
  "interactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    type: interactionTypeEnum("type").notNull().default("nota"),
    summary: text("summary").notNull(),
    /** Tarea pendiente: qué sigue, para cuándo y si ya se hizo. */
    nextStep: text("next_step"),
    nextFollowUp: date("next_follow_up"),
    followUpDoneAt: timestamp("follow_up_done_at", { withTimezone: true }),
    /** Cambio de etapa del cliente que quedó registrado con esta actividad. */
    fromStage: clientStatusEnum("from_stage"),
    toStage: clientStatusEnum("to_stage"),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("interactions_client_idx").on(t.clientId)],
);

export const inquiryStatusEnum = pgEnum("inquiry_status", [
  "nueva",
  "en_gestion",
  "convertida",
  "descartada",
]);

/** Solicitudes recibidas desde la web pública (formulario de contacto / ficha). */
export const inquiries = pgTable("inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** Vacío solo en las anotadas a mano (alguien que llamó y no dio correo). */
  email: text("email"),
  phone: text("phone"),
  city: text("city"),
  message: text("message").notNull(),
  /** contacto | donadora (otra finca ofrece una donadora). */
  kind: text("kind").$type<InquiryKind>().notNull().default("contacto"),
  country: text("country"),
  /** Finca, empresa o asociación. */
  company: text("company"),
  service: text("service").$type<ServiceKey>(),
  details: jsonb("details").$type<DonorOffer>(),
  animalId: uuid("animal_id").references(() => animals.id, { onDelete: "set null" }),
  status: inquiryStatusEnum("status").notNull().default("nueva"),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
  /** Comisionista por cuyo link llegó la consulta. */
  agentId: uuid("agent_id").references(() => agents.id, { onDelete: "set null" }),
  dataConsent: boolean("data_consent").notNull().default(false),
  ...timestamps,
});

/**
 * Directorio ganadero: posibles compradores cargados de un reporte. Va aparte de `clients` para que no
 * altere las cuentas del tablero; al interesarse, se pasan a clientes.
 */
export const ranchers = pgTable(
  "ranchers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    docNumber: text("doc_number").unique(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    /** Finca principal: la de más animales. */
    department: text("department").notNull(),
    municipality: text("municipality").notNull(),
    vereda: text("vereda"),
    /** Suma de los animales de todas sus fincas. */
    animals: integer("animals").notNull().default(0),
    farms: jsonb("farms").$type<Farm[]>().notNull().default([]),
    /** «Córdoba» y «Córdoba|Montería» por cada finca, para filtrar. */
    places: text("places").array().notNull().default(sql`'{}'::text[]`),
    search: text("search").notNull(),
    status: text("status").$type<RancherStatus>().notNull().default("sin_contactar"),
    notes: text("notes"),
    source: text("source"),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("ranchers_animals_idx").on(t.animals.desc().nullsFirst(), t.id),
    index("ranchers_places_idx").using("gin", t.places),
    index("ranchers_search_idx").using("gin", sql`to_tsvector('simple', ${t.search})`),
    index("ranchers_status_idx").on(t.status),
    index("ranchers_client_idx").on(t.clientId),
  ],
).enableRLS();

/* ─────────────────────────────── Sanidad y pesajes ─────────────────────────────── */

/** Hoja de vida del animal: pesajes, vacunas, tratamientos y exámenes. */
export const animalEvents = pgTable(
  "animal_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    animalId: uuid("animal_id").notNull().references(() => animals.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    kind: text("kind").$type<EventKind>().notNull(),
    /** Qué se aplicó o qué se examinó. */
    detail: text("detail"),
    weightKg: numeric("weight_kg", { precision: 7, scale: 1 }),
    result: text("result").$type<ExamResult>(),
    /** Cuándo toca repetir, y si ya se hizo. */
    nextDate: date("next_date"),
    nextDoneAt: timestamp("next_done_at", { withTimezone: true }),
    /** Tiempo de retiro del medicamento: hasta este día no va a sacrificio. */
    withdrawalUntil: date("withdrawal_until"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("animal_events_animal_idx").on(t.animalId, t.date), index("animal_events_date_idx").on(t.date), index("animal_events_next_idx").on(t.nextDate)],
).enableRLS();

/* ─────────────────────────────── Laboratorio y banco genético ─────────────────────────────── */

/** Un trabajo del laboratorio: aspiración con producción de embriones, transferencia o congelación. */
export const labJobs = pgTable(
  "lab_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("number").notNull().unique(),
    kind: text("kind").$type<JobKind>().notNull(),
    status: text("status").$type<JobStatus>().notNull().default("programado"),
    date: date("date").notNull(),
    /** Vacío = trabajo para la propia ganadería. */
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    /** El nombre se guarda siempre: el animal puede ser de otra finca o borrarse después. */
    donorId: uuid("donor_id").references(() => animals.id, { onDelete: "set null" }),
    donorName: text("donor_name"),
    sireId: uuid("sire_id").references(() => animals.id, { onDelete: "set null" }),
    sireName: text("sire_name"),
    oocytes: integer("oocytes"),
    viable: integer("viable"),
    embryos: integer("embryos"),
    frozen: integer("frozen"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("lab_jobs_date_idx").on(t.date), index("lab_jobs_donor_idx").on(t.donorId), index("lab_jobs_client_idx").on(t.clientId)],
).enableRLS();

/** Cada embrión transferido a una receptora y si quedó preñada. */
export const labTransfers = pgTable(
  "lab_transfers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id").notNull().references(() => labJobs.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    recipient: text("recipient").notNull(),
    checkDate: date("check_date"),
    result: text("result").$type<TransferResult>().notNull().default("por_confirmar"),
    dueDate: date("due_date"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [index("lab_transfers_job_idx").on(t.jobId)],
).enableRLS();

/** Termos de nitrógeno. */
export const tanks = pgTable("tanks", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  location: text("location"),
  lastFill: date("last_fill"),
  nextFill: date("next_fill"),
  notes: text("notes"),
  ...timestamps,
}).enableRLS();

/** Pajillas o embriones guardados en un mismo sitio del termo. */
export const lots = pgTable(
  "lots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tankId: uuid("tank_id").notNull().references(() => tanks.id, { onDelete: "restrict" }),
    kind: text("kind").$type<LotKind>().notNull(),
    /** Toro, o donadora × toro. */
    label: text("label").notNull(),
    canister: text("canister"),
    cane: text("cane"),
    /** Siempre es la suma de sus movimientos. */
    units: integer("units").notNull().default(0),
    /** Producto del catálogo al que corresponde, para comparar cantidades. */
    animalId: uuid("animal_id").references(() => animals.id, { onDelete: "set null" }),
    /** De quién es. Vacío = propio. */
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    jobId: uuid("job_id").references(() => labJobs.id, { onDelete: "set null" }),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [index("lots_tank_idx").on(t.tankId), index("lots_animal_idx").on(t.animalId)],
).enableRLS();

export const lotMoves = pgTable(
  "lot_moves",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id").notNull().references(() => lots.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    reason: text("reason").$type<MoveReason>().notNull(),
    delta: integer("delta").notNull(),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lot_moves_lot_idx").on(t.lotId)],
).enableRLS();

/* ─────────────────────────────── API, auditoría, analítica ─────────────────────────────── */

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** Prefijo visible (lfc_xxxxxxxx) para identificar la llave sin exponerla. */
  prefix: text("prefix").notNull().unique(),
  /** SHA-256 de la llave completa. La llave en claro nunca se guarda. */
  hash: text("hash").notNull().unique(),
  scopes: jsonb("scopes").$type<string[]>().notNull().default([]),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorType: text("actor_type").notNull(), // user | api_key | system | public
    actorId: text("actor_id"),
    action: text("action").notNull(), // p. ej. animal.create
    entity: text("entity"),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ipHash: text("ip_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

/** Eventos de analítica propia (solo se registran con consentimiento de cookies). */
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    type: text("type").notNull(), // page_view | animal_view | breed_view | cta_click | install
    path: text("path").notNull(),
    entityId: text("entity_id"),
    referrer: text("referrer"),
    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    device: text("device"), // mobile | tablet | desktop
    standalone: boolean("standalone").notNull().default(false), // abierto como PWA instalada
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("analytics_created_idx").on(t.createdAt),
    index("analytics_type_idx").on(t.type, t.entityId),
  ],
);

/* ─────────────────────────────────── Relaciones ─────────────────────────────────── */

export const breedsRelations = relations(breeds, ({ many }) => ({ animals: many(animals) }));
export const animalsRelations = relations(animals, ({ one, many }) => ({
  breed: one(breeds, { fields: [animals.breedId], references: [breeds.id] }),
  saleItems: many(saleItems),
}));
export const clientsRelations = relations(clients, ({ many, one }) => ({
  sales: many(sales),
  interactions: many(interactions),
  owner: one(user, { fields: [clients.ownerId], references: [user.id] }),
  agent: one(agents, { fields: [clients.agentId], references: [agents.id] }),
}));
export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, { fields: [saleItems.saleId], references: [sales.id] }),
  animal: one(animals, { fields: [saleItems.animalId], references: [animals.id] }),
}));
export const salePaymentsRelations = relations(salePayments, ({ one }) => ({
  sale: one(sales, { fields: [salePayments.saleId], references: [sales.id] }),
}));
export const saleDocumentsRelations = relations(saleDocuments, ({ one }) => ({
  sale: one(sales, { fields: [saleDocuments.saleId], references: [sales.id] }),
}));
export const salesRelations = relations(sales, ({ one, many }) => ({
  client: one(clients, { fields: [sales.clientId], references: [clients.id] }),
  items: many(saleItems),
  payments: many(salePayments),
  documents: many(saleDocuments),
  agent: one(agents, { fields: [sales.agentId], references: [agents.id] }),
  commission: one(commissions, { fields: [sales.id], references: [commissions.saleId] }),
}));
export const agentsRelations = relations(agents, ({ many }) => ({
  clients: many(clients),
  sales: many(sales),
  commissions: many(commissions),
  clicks: many(referralClicks),
  inquiries: many(inquiries),
}));
export const commissionsRelations = relations(commissions, ({ one }) => ({
  agent: one(agents, { fields: [commissions.agentId], references: [agents.id] }),
  sale: one(sales, { fields: [commissions.saleId], references: [sales.id] }),
}));
export const referralClicksRelations = relations(referralClicks, ({ one }) => ({
  agent: one(agents, { fields: [referralClicks.agentId], references: [agents.id] }),
}));
export const interactionsRelations = relations(interactions, ({ one }) => ({
  client: one(clients, { fields: [interactions.clientId], references: [clients.id] }),
  user: one(user, { fields: [interactions.userId], references: [user.id] }),
}));
export const inquiriesRelations = relations(inquiries, ({ one }) => ({
  animal: one(animals, { fields: [inquiries.animalId], references: [animals.id] }),
  agent: one(agents, { fields: [inquiries.agentId], references: [agents.id] }),
}));

export type Breed = typeof breeds.$inferSelect;
export type Animal = typeof animals.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type SaleItem = typeof saleItems.$inferSelect;
export type SalePayment = typeof salePayments.$inferSelect;
export type SaleDocument = typeof saleDocuments.$inferSelect;
export type Inquiry = typeof inquiries.$inferSelect;
export type Agent = typeof agents.$inferSelect;
export type AnimalEvent = typeof animalEvents.$inferSelect;
export type LabJob = typeof labJobs.$inferSelect;
export type LabTransfer = typeof labTransfers.$inferSelect;
export type Tank = typeof tanks.$inferSelect;
export type Lot = typeof lots.$inferSelect;
export type Rancher = typeof ranchers.$inferSelect;
export type Commission = typeof commissions.$inferSelect;

/** Contenido editable del sitio público (portada, cifras, contacto, redes, aviso). */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

/** Dispositivos vinculados: lectores RFID, códigos de barras, básculas, NFC… */
export const devices = pgTable("devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** rfid | barcode | scale | nfc */
  kind: text("kind").notNull(),
  /** ble | bt_serial | usb_serial | hid | camera | nfc | api */
  transport: text("transport").notNull(),
  /** Perfil de fabricante (ver src/lib/devices/profiles.ts). */
  profile: text("profile").notNull().default("generic"),
  config: jsonb("config").$type<Record<string, string | number | boolean>>().notNull().default({}),
  active: boolean("active").notNull().default(true),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

/** Bitácora de lecturas (chips, códigos, pesos) con el bovino identificado. */
export const deviceReadings = pgTable(
  "device_readings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id").references(() => devices.id, { onDelete: "set null" }),
    /** eid | barcode | weight | text */
    kind: text("kind").notNull(),
    value: text("value").notNull(),
    raw: text("raw"),
    animalId: uuid("animal_id").references(() => animals.id, { onDelete: "set null" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    source: text("source").notNull().default("app"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("readings_created_idx").on(t.createdAt), index("readings_value_idx").on(t.value)],
);
export type Device = typeof devices.$inferSelect;
export type DeviceReading = typeof deviceReadings.$inferSelect;
