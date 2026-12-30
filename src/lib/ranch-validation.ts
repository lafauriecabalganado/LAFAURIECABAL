/** Validación de sanidad, laboratorio y banco genético. */
import { z } from "zod";
import { todayBogota } from "./format";
import { eventKindKeys, examResultKeys } from "./herd";
import { jobKindKeys, jobStatusKeys, lotKindKeys, moveReasonKeys, transferResultKeys } from "./lab";
import { optDate, optInt, optNumber, optText, text } from "./validation";

const realDay = (v: string) => { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().startsWith(v); };
const day = z.string("Elija la fecha").regex(/^\d{4}-\d{2}-\d{2}$/, "Elija la fecha").refine(realDay, "Esa fecha no existe");
const pastDay = day.refine((v) => v <= todayBogota(), "La fecha no puede ser futura");
const optId = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid().nullable());
/** Peso con coma o punto decimal. */
const kilos = z.preprocess((v) => (typeof v === "string" ? v.trim().replace(",", ".") : v), optNumber).refine((v) => v == null || (v > 0 && v <= 2000), "Escriba el peso en kilos, entre 1 y 2.000");

const eventFields = z.object({
  date: pastDay,
  kind: z.enum(eventKindKeys, "Elija qué va a anotar"),
  detail: optText(160),
  result: z.preprocess((v) => v || null, z.enum(examResultKeys).nullable()),
  nextDate: optDate,
  withdrawalUntil: optDate,
  notes: optText(1000),
});
type EventFields = z.infer<typeof eventFields>;
/** Cada tipo guarda solo lo suyo: un pesaje no lleva resultado ni un examen lleva retiro. */
const tidy = <T extends EventFields>(d: T): T => ({
  ...d,
  result: d.kind === "examen" ? (d.result ?? "pendiente") : null,
  withdrawalUntil: d.kind === "peso" || d.kind === "examen" ? null : d.withdrawalUntil,
});
const checkEvent = (d: EventFields, ctx: z.RefinementCtx) => {
  const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (d.kind !== "peso" && !d.detail) bad("detail", d.kind === "examen" ? "Escriba qué se examinó" : "Escriba qué se aplicó o qué se hizo");
  if (d.nextDate && d.nextDate <= d.date) bad("nextDate", "La próxima vez debe ser después de la fecha");
  if (d.withdrawalUntil && d.withdrawalUntil < d.date) bad("withdrawalUntil", "El retiro no puede terminar antes de aplicar");
};

/** Anotar a uno o a varios animales a la vez. En los pesajes, cada uno trae su peso. */
export const eventsInput = eventFields
  .extend({ animals: z.array(z.object({ id: z.string().uuid(), weightKg: kilos })).min(1, "Elija al menos un animal").max(500, "Máximo 500 animales a la vez") })
  .superRefine((d, ctx) => {
    checkEvent(d, ctx);
    if (d.kind === "peso" && d.animals.some((a) => a.weightKg == null)) ctx.addIssue({ code: "custom", path: ["animals"], message: "Falta el peso de algún animal" });
  })
  .transform(tidy);
export const eventInput = eventFields
  .extend({ weightKg: kilos })
  .superRefine((d, ctx) => {
    checkEvent(d, ctx);
    if (d.kind === "peso" && d.weightKg == null) ctx.addIssue({ code: "custom", path: ["weightKg"], message: "Escriba el peso" });
  })
  .transform((d) => ({ ...tidy(d), weightKg: d.kind === "peso" ? d.weightKg : null }));

export const jobInput = z
  .object({
    kind: z.enum(jobKindKeys, "Elija el tipo de trabajo"),
    status: z.enum(jobStatusKeys).default("programado"),
    date: day,
    clientId: optId,
    donorId: optId,
    donorName: optText(120),
    sireId: optId,
    sireName: optText(120),
    oocytes: optInt,
    viable: optInt,
    embryos: optInt,
    frozen: optInt,
    notes: optText(2000),
  })
  .superRefine((d, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (d.kind === "pive" && !d.donorId && !d.donorName) bad("donorName", "Diga cuál es la donadora");
    if (d.oocytes != null && d.viable != null && d.viable > d.oocytes) bad("viable", "No puede haber más ovocitos viables que recogidos");
    if (d.viable != null && d.embryos != null && d.embryos > d.viable) bad("embryos", "No puede haber más embriones que ovocitos viables");
    if (d.kind === "pive" && d.embryos != null && d.frozen != null && d.frozen > d.embryos) bad("frozen", "No puede congelar más embriones de los que se produjeron");
  })
  // Cada tipo guarda solo sus números: al cambiar de tipo no quedan datos escondidos.
  .transform((d) => ({ ...d, ...(d.kind !== "pive" && { oocytes: null, viable: null, embryos: null }), ...(d.kind === "transferencia" && { frozen: null }) }));

export const transferInput = z
  .object({ date: day, recipient: text(120).min(1, "Escriba cuál es la receptora"), checkDate: optDate, result: z.enum(transferResultKeys).default("por_confirmar"), dueDate: optDate, notes: optText(500) })
  .superRefine((d, ctx) => {
    if (d.checkDate && d.checkDate < d.date) ctx.addIssue({ code: "custom", path: ["checkDate"], message: "El chequeo no puede ser antes de la transferencia" });
    if (d.dueDate && d.dueDate <= d.date) ctx.addIssue({ code: "custom", path: ["dueDate"], message: "El parto debe ser después de la transferencia" });
  })
  .transform((d) => ({ ...d, dueDate: d.result === "prenada" ? d.dueDate : null }));

export const tankInput = z
  .object({ name: text(80).min(1, "Póngale un nombre al termo"), location: optText(120), lastFill: optDate, nextFill: optDate, notes: optText(500) })
  .refine((d) => !d.lastFill || !d.nextFill || d.nextFill > d.lastFill, { path: ["nextFill"], message: "La próxima recarga debe ser después de la última" });

export const lotInput = z.object({
  tankId: z.string("Elija el termo").uuid("Elija el termo"),
  kind: z.enum(lotKindKeys, "Elija pajillas o embriones"),
  label: text(160).min(1, "Escriba de qué toro o cruce son"),
  canister: optText(20),
  cane: optText(20),
  animalId: optId,
  clientId: optId,
  jobId: optId,
  notes: optText(500),
});
export const firstUnits = optInt.refine((v): v is number => v != null && v > 0, "Escriba cuántas entran");

export const moveInput = z
  .object({ lotId: z.string().uuid(), date: pastDay, reason: z.enum(moveReasonKeys, "Elija qué pasó"), units: optInt.refine((v): v is number => v != null, "Escriba cuántas"), note: optText(200) })
  .refine((d) => d.reason === "ajuste" || d.units > 0, { path: ["units"], message: "Escriba cuántas" });
