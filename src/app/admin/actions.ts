"use server";
/**
 * Acciones del CRM. Cada una: (1) verifica sesión y rol, (2) valida con Zod,
 * (3) ejecuta vía la capa de servicios, (4) registra auditoría, (5) revalida vistas.
 */
import { randomUUID } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword } from "better-auth/crypto";
import { db, t } from "@/db";
import { getAuth } from "@/lib/auth";
import { clientIp, hashIp } from "@/lib/crypto";
import {
  agentInput,
  animalInput,
  apiKeyInput,
  deviceInput,
  readingInput,
  breedInput,
  clientInput,
  costsInput,
  expenseInput,
  formToObject,
  interactionEdit,
  interactionInput,
  manualInquiryInput,
  rancherInput,
  documentInput,
  paymentInput,
  saleInput,
  saleStatusInput,
  transportInput,
  zodErrors,
} from "@/lib/validation";
import { generateApiKey } from "@/server/api";
import { audit } from "@/server/audit";
import { AuthError, assertRole, type Role } from "@/server/session";
import * as svc from "@/server/services";
import * as sales from "@/server/sales";
import { addActivity } from "@/server/quotes";
import { saveFiscal } from "@/server/fiscal";
import { fiscalInput, toFiscal } from "@/lib/fiscal";
import * as agents from "@/server/agents";
import * as books from "@/server/expenses";
import * as directory from "@/server/ranchers";
import { siteUrl } from "@/lib/brand";
import { saveSiteContent } from "@/server/site-content";
import { siteContentSchema } from "@/lib/site-content";
import { z } from "zod";

export type FormState = { ok?: boolean; error?: string; fields?: Record<string, string>; data?: Record<string, string> };

async function ipHash() {
  return hashIp(clientIp(await headers()));
}

function fail(e: unknown): FormState {
  if (e instanceof AuthError) return { error: e.message };
  // Drizzle envuelve el error de la base de datos en `cause`.
  if (e instanceof Error && /unique|duplicate/i.test(`${e.message} ${(e.cause as Error | undefined)?.message ?? ""}`)) return { error: "Ya existe un registro con ese identificador (registro / documento)." };
  if (e instanceof Error && e.message.length < 200 && !/sql|postgres|relation|failed query/i.test(e.message)) return { error: e.message };
  console.error("[admin]", e);
  return { error: "No se pudo completar la operación." };
}

const uuid = z.string().uuid();
const editIdOf = (fd: FormData) => {
  const v = fd.get("id");
  return typeof v === "string" && v ? uuid.parse(v) : undefined;
};

/** Borra un registro: permiso, auditoría y regreso. `run` puede devolver un aviso para mostrar en vez de cerrar. */
async function remove(min: Role, fd: FormData, type: string, run: (id: string, userId: string) => Promise<string | void>, ids: z.ZodType<string> = uuid): Promise<FormState> {
  try {
    const user = await assertRole(min);
    const id = ids.parse(fd.get("id"));
    const notice = await run(id, user.id);
    await audit({ type: "user", id: user.id }, notice ? `${type}.archive` : `${type}.delete`, { type, id }, {}, await ipHash());
    revalidatePath("/", "layout");
    if (notice) return { ok: true, data: { notice } };
  } catch (e) {
    return fail(e);
  }
  const back = fd.get("volver");
  if (typeof back === "string" && /^\/admin(\/[a-z0-9-]+)+$/.test(back)) redirect(back);
  return { ok: true };
}

/* ─────────────── Bovinos ─────────────── */

export async function saveAnimalAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string | undefined;
  try {
    const user = await assertRole("vendedor");
    const existing = fd.get("id");
    const editId = typeof existing === "string" && existing ? uuid.parse(existing) : undefined;
    const parsed = animalInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await svc.saveAnimal(parsed.data, user.id, editId);
    id = row.id;
    await audit({ type: "user", id: user.id }, editId ? "animal.update" : "animal.create", { type: "animal", id: row.id }, { name: row.name }, await ipHash());
    revalidatePath("/admin/bovinos");
    revalidatePath("/catalogo");
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/bovinos?guardado=${id}`);
}

export async function deleteAnimalAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "animal", async (id) => {
    const r = await svc.deleteAnimal(id);
    if (r.archived) return "Tiene ventas registradas, así que no se borró: quedó como «No disponible» y ya no aparece en la página. Así no se pierde el historial.";
  });
}

/* ─────────────── Razas ─────────────── */

export async function saveBreedAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const existing = fd.get("id");
    const editId = typeof existing === "string" && existing ? uuid.parse(existing) : undefined;
    const parsed = breedInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await svc.saveBreed(parsed.data, editId);
    await audit({ type: "user", id: user.id }, editId ? "breed.update" : "breed.create", { type: "breed", id: row.id }, { name: row.name }, await ipHash());
    revalidatePath("/admin/razas");
    revalidatePath("/razas");
  } catch (e) {
    return fail(e);
  }
  redirect("/admin/razas");
}

export async function deleteBreedAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "breed", async (id) => {
    const choice = fd.get("registros");
    const moveTo = uuid.safeParse(fd.get("destino")).data;
    if (choice === "pasar" && !moveTo) throw new Error("Elija a qué raza pasarlos.");
    await svc.deleteBreed(id, choice === "borrar" || choice === "pasar" ? { total: Number(fd.get("total")), moveTo: choice === "pasar" ? moveTo : undefined } : undefined);
  });
}

/* ─────────────── Clientes ─────────────── */

export async function saveClientAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const user = await assertRole("vendedor");
    const existing = fd.get("id");
    const editId = typeof existing === "string" && existing ? uuid.parse(existing) : undefined;
    const parsed = clientInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await svc.saveClient(parsed.data, user.id, editId);
    id = row.id;
    await audit({ type: "user", id: user.id }, editId ? "client.update" : "client.create", { type: "client", id: row.id }, {}, await ipHash());
    revalidatePath("/admin/clientes");
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/clientes/${id}`);
}

export async function deleteClientAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "client", (id) => svc.deleteClient(id));
}

export async function addInteractionAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const parsed = interactionInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    const made = await addActivity(parsed.data, user.id);
    const { clientId, type, stage } = parsed.data;
    await audit({ type: "user", id: user.id }, stage ? "client.stage" : "interaction.create", { type: "client", id: clientId }, { type, ...(stage && { status: stage }), ...(made && { quotes: made.ids.length }) }, await ipHash());
    revalidatePath("/admin", "layout");
    return made ? { ok: true, data: { quotes: JSON.stringify(made.list), message: made.message, phone: made.phone ?? "" } } : { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function updateInteractionAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const id = uuid.parse(fd.get("id"));
    const parsed = interactionEdit.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    const row = await svc.updateInteraction(id, parsed.data);
    await audit({ type: "user", id: user.id }, "interaction.update", { type: "client", id: row.clientId }, { type: row.type });
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Marca una tarea como hecha, o la deja pendiente otra vez. */
export async function toggleTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const id = uuid.parse(fd.get("id"));
    const done = fd.get("done") === "1";
    const { clientId } = await svc.setTaskDone(id, done);
    await audit({ type: "user", id: user.id }, done ? "task.done" : "task.reopen", { type: "client", id: clientId });
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteInteractionAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "interaction", async (id) => void (await svc.deleteInteraction(id)));
}

/* ─────────────── Ventas ─────────────── */

export async function saveSaleAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = saleInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await sales.saveSale(parsed.data, user.id, editId);
    id = row.id;
    await audit({ type: "user", id: user.id }, editId ? "sale.update" : "sale.create", { type: "sale", id }, { status: row.status, totalCop: row.totalCop }, await ipHash());
    revalidatePath("/", "layout");
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/ventas/${id}`);
}

export async function deleteSaleAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "sale", async (id) => void (await sales.deleteSale(id)));
}

/** Guarda una parte de la venta (estado, pago, documento o transporte) y refresca lo que depende de ella. */
async function salePart<T>(fd: FormData, schema: z.ZodType<T>, event: string, run: (data: T, userId: string) => Promise<Record<string, unknown> | void>): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const parsed = schema.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const detail = await run(parsed.data, user.id);
    const saleId = fd.get("saleId") ?? fd.get("id");
    await audit({ type: "user", id: user.id }, event, { type: "sale", id: String(saleId) }, detail ?? {}, await ipHash());
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setSaleStatusAction(_: FormState, fd: FormData) {
  return salePart(fd, saleStatusInput, "sale.status", async (d, userId) => {
    const r = await sales.setSaleStatus(d, userId);
    return { from: r.from, to: r.sale.status };
  });
}
export async function addPaymentAction(_: FormState, fd: FormData) {
  return salePart(fd, paymentInput, "sale.payment", async (d, userId) => {
    await sales.addPayment(d, userId);
    return { amountCop: d.amountCop };
  });
}
export async function deletePaymentAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "sale_payment", (id, userId) => sales.deletePayment(id, userId));
}
export async function saveDocumentAction(_: FormState, fd: FormData) {
  return salePart(fd, documentInput, "sale.document", async (d) => {
    await sales.saveDocument(d);
    return { kind: d.kind, status: d.status };
  });
}
export async function deleteDocumentAction(_: FormState, fd: FormData) {
  return remove("vendedor", fd, "sale_document", (id) => sales.deleteDocument(id));
}
export async function saveTransportAction(_: FormState, fd: FormData) {
  return salePart(fd, transportInput, "sale.transport", (d) => sales.saveTransport(d));
}

/** Datos del vendedor y reglas de impuestos. */
export async function saveFiscalAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const raw = unflatten(fd) as { seller?: Record<string, unknown>; rules?: Record<string, unknown> };
    // Los años son claves, no posiciones: se leen aparte para que no se vuelvan una lista.
    const uvt = Object.fromEntries([...fd.entries()].filter(([k, v]) => k.startsWith("rules.uvt.") && v !== "").map(([k, v]) => [k.slice(10), v]));
    const parsed = fiscalInput.safeParse({ seller: { ...raw.seller, invoicing: raw.seller?.invoicing === "si" }, rules: { ...raw.rules, uvt } });
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    await saveFiscal(toFiscal(parsed.data), user.id);
    await audit({ type: "user", id: user.id }, "fiscal.update", { type: "site", id: "fiscal" }, {}, await ipHash());
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ─────────────── Gastos y costos (solo administradores) ─────────────── */

export async function saveExpenseAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const existing = fd.get("id");
    const editId = typeof existing === "string" && existing ? uuid.parse(existing) : undefined;
    const raw = formToObject(fd);
    const parsed = expenseInput.safeParse(raw);
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error), data: Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Record<string, string> };
    const row = await books.saveExpense(parsed.data, user.id, editId);
    await audit({ type: "user", id: user.id }, editId ? "expense.update" : "expense.create", { type: "expense", id: row.id }, { category: row.category, amountCop: row.amountCop }, await ipHash());
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/gastos");
  redirect("/admin/gastos?guardado=1");
}

export async function deleteExpenseAction(fd: FormData) {
  const user = await assertRole("admin");
  const id = uuid.parse(fd.get("id"));
  const row = await books.deleteExpense(id);
  if (row) await audit({ type: "user", id: user.id }, "expense.delete", { type: "expense", id }, { date: row.date, category: row.category, amountCop: row.amountCop, description: row.description }, await ipHash());
  revalidatePath("/admin/gastos");
}

/** Guarda solo los costos que cambiaron. */
export async function saveCostsAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const parsed = costsInput.safeParse(JSON.parse(String(fd.get("costs") ?? "[]")));
    if (!parsed.success) return { error: "Hay un costo mal escrito. Use solo números, por ejemplo 12.500.000." };
    if (!parsed.data.length) return { ok: true };
    await books.saveCosts(parsed.data);
    await audit({ type: "user", id: user.id }, "animal.costs", undefined, { count: parsed.data.length }, await ipHash());
    revalidatePath("/admin/gastos");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ─────────────── Comisionistas ─────────────── */

export async function saveAgentAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const user = await assertRole("admin");
    const existing = fd.get("id");
    const editId = typeof existing === "string" && existing ? uuid.parse(existing) : undefined;
    const parsed = agentInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await agents.saveAgent(parsed.data, user.id, editId);
    await audit({ type: "user", id: user.id }, editId ? "agent.update" : "agent.create", { type: "agent", id: row.id }, { code: row.code, commissionBps: row.commissionBps }, await ipHash());
    revalidatePath("/admin/comisionistas");
    id = row.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/comisionistas/${id}`);
}

export async function deleteAgentAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "agent", (id) => agents.deleteAgent(id));
}

export type PortalState = { url?: string; error?: string };

/** Genera el link privado del panel del comisionista. El token solo se muestra esta vez. */
export async function issuePortalAction(_: PortalState, fd: FormData): Promise<PortalState> {
  try {
    const user = await assertRole("admin");
    const id = uuid.parse(fd.get("id"));
    const token = await agents.issuePortalToken(id);
    await audit({ type: "user", id: user.id }, "agent.portal_issue", { type: "agent", id }, {}, await ipHash());
    revalidatePath(`/admin/comisionistas/${id}`);
    return { url: `${siteUrl}/comisionista/${token}` };
  } catch (e) {
    return { error: fail(e).error };
  }
}

export async function revokePortalAction(fd: FormData) {
  const user = await assertRole("admin");
  const id = uuid.parse(fd.get("id"));
  await agents.revokePortalToken(id);
  await audit({ type: "user", id: user.id }, "agent.portal_revoke", { type: "agent", id }, {}, await ipHash());
  revalidatePath(`/admin/comisionistas/${id}`);
}

export async function payCommissionAction(fd: FormData) {
  const user = await assertRole("admin");
  const id = uuid.parse(fd.get("id"));
  const ref = z.string().trim().max(120).parse(fd.get("paymentRef") ?? "") || null;
  const row = await agents.markCommissionPaid(id, ref, user.id);
  await audit({ type: "user", id: user.id }, "commission.paid", { type: "commission", id }, { amountCop: row.amountCop, paymentRef: ref }, await ipHash());
  revalidatePath("/admin/comisionistas", "layout");
  revalidatePath("/admin");
}

export async function revertCommissionAction(fd: FormData) {
  const user = await assertRole("admin");
  const id = uuid.parse(fd.get("id"));
  await agents.revertCommissionPayment(id);
  await audit({ type: "user", id: user.id }, "commission.revert", { type: "commission", id }, {}, await ipHash());
  revalidatePath("/admin/comisionistas", "layout");
}

/* ─────────────── Consultas web ─────────────── */

export async function convertInquiryAction(fd: FormData) {
  const user = await assertRole("vendedor");
  const id = uuid.parse(fd.get("id"));
  const client = await svc.convertInquiry(id, user.id);
  await audit({ type: "user", id: user.id }, "inquiry.convert", { type: "inquiry", id }, { clientId: client.id });
  revalidatePath("/admin/consultas");
  redirect(`/admin/clientes/${client.id}`);
}

export async function setInquiryStatusAction(fd: FormData) {
  const user = await assertRole("vendedor");
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(["nueva", "en_gestion", "descartada"]).parse(fd.get("status"));
  await db.update(t.inquiries).set({ status }).where(eq(t.inquiries.id, id));
  await audit({ type: "user", id: user.id }, "inquiry.status", { type: "inquiry", id }, { status });
  revalidatePath("/admin/consultas");
}

export async function saveInquiryAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = manualInquiryInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    const row = await svc.saveInquiry(parsed.data, editId);
    await audit({ type: "user", id: user.id }, editId ? "inquiry.update" : "inquiry.create", { type: "inquiry", id: row.id }, {}, await ipHash());
    revalidatePath("/admin", "layout");
  } catch (e) {
    return fail(e);
  }
  redirect("/admin/consultas");
}

export async function deleteInquiryAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "inquiry", async (id) => void (await svc.deleteInquiry(id)));
}

/* ─────────────── Directorio ganadero ─────────────── */

export async function saveRancherAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = rancherInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    id = await directory.saveRancher(parsed.data, editId);
    await audit({ type: "user", id: user.id }, editId ? "rancher.update" : "rancher.create", { type: "rancher", id }, {}, await ipHash());
    revalidatePath("/admin/directorio", "layout");
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/directorio/${id}`);
}

export async function convertRancherAction(fd: FormData) {
  const user = await assertRole("vendedor");
  const id = uuid.parse(fd.get("id"));
  const clientId = await directory.convertRancher(id, user.id);
  await audit({ type: "user", id: user.id }, "rancher.convert", { type: "rancher", id }, { clientId });
  revalidatePath("/admin", "layout");
  redirect(`/admin/clientes/${clientId}`);
}

export async function deleteRancherAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "rancher", (id) => directory.deleteRancher(id));
}

/* ─────────────── Llaves de API ─────────────── */

export async function createApiKeyAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const parsed = apiKeyInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    const { key, prefix, hash } = generateApiKey();
    const expiresAt = parsed.data.expiresInDays ? new Date(Date.now() + parsed.data.expiresInDays * 86_400_000) : null;
    const [row] = await db
      .insert(t.apiKeys)
      .values({ name: parsed.data.name, prefix, hash, scopes: parsed.data.scopes, expiresAt, createdBy: user.id })
      .returning();
    await audit({ type: "user", id: user.id }, "api_key.create", { type: "api_key", id: row.id }, { scopes: parsed.data.scopes }, await ipHash());
    revalidatePath("/admin/configuracion");
    // La llave en claro se muestra UNA sola vez.
    return { ok: true, data: { key } };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeApiKeyAction(fd: FormData) {
  const user = await assertRole("admin");
  const id = uuid.parse(fd.get("id"));
  await db.update(t.apiKeys).set({ revokedAt: new Date() }).where(eq(t.apiKeys.id, id));
  await audit({ type: "user", id: user.id }, "api_key.revoke", { type: "api_key", id }, {}, await ipHash());
  revalidatePath("/admin/configuracion");
}

/** Cambia el nombre y los permisos. La llave sigue siendo la misma. */
export async function updateApiKeyAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const id = uuid.parse(fd.get("id"));
    const parsed = apiKeyInput.omit({ expiresInDays: true }).safeParse({ scopes: [], ...formToObject(fd) });
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    await db.update(t.apiKeys).set(parsed.data).where(eq(t.apiKeys.id, id));
    await audit({ type: "user", id: user.id }, "api_key.update", { type: "api_key", id }, { scopes: parsed.data.scopes }, await ipHash());
    revalidatePath("/admin/configuracion");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteApiKeyAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "api_key", async (id) => void (await db.delete(t.apiKeys).where(eq(t.apiKeys.id, id))));
}

/* ─────────────── Usuarios del equipo ─────────────── */

const userInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(["admin", "vendedor", "lector"]),
  password: z
    .string()
    .min(12, "Mínimo 12 caracteres")
    .max(128)
    .regex(/[A-Z]/, "Incluya una mayúscula")
    .regex(/[a-z]/, "Incluya una minúscula")
    .regex(/\d/, "Incluya un número"),
});

export async function createUserAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const admin = await assertRole("admin");
    const parsed = userInput.safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    const exists = await db.query.user.findFirst({ where: eq(t.user.email, parsed.data.email) });
    if (exists) return { error: "Ya existe un usuario con ese correo." };
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(t.user).values({ id, name: parsed.data.name, email: parsed.data.email, role: parsed.data.role, emailVerified: true });
      await tx.insert(t.account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(parsed.data.password) });
    });
    await audit({ type: "user", id: admin.id }, "user.create", { type: "user", id }, { role: parsed.data.role }, await ipHash());
    revalidatePath("/admin/configuracion");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function updateUserAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const admin = await assertRole("admin");
    const id = z.string().min(1).parse(fd.get("id"));
    const raw = formToObject(fd);
    const parsed = userInput.partial({ password: true, role: true }).safeParse({ ...raw, password: raw.password || undefined });
    if (!parsed.success) return { error: "Revise los campos.", fields: zodErrors(parsed.error) };
    const { password, role, ...rest } = parsed.data;
    const same = await db.query.user.findFirst({ where: eq(t.user.email, rest.email), columns: { id: true } });
    if (same && same.id !== id) return { error: "Ya existe un usuario con ese correo." };
    const self = id === admin.id; // nadie se cambia el rol a sí mismo: siempre queda un administrador
    const current = self ? (await getAuth().api.getSession({ headers: await headers() }))?.session.token : undefined;
    await db.transaction(async (tx) => {
      const [row] = await tx.update(t.user).set({ ...rest, ...(role && !self ? { role } : {}), updatedAt: new Date() }).where(eq(t.user.id, id)).returning({ id: t.user.id });
      if (!row) throw new Error("Ese usuario ya no existe.");
      if (!password) return;
      const hash = await hashPassword(password);
      const changed = await tx.update(t.account).set({ password: hash, updatedAt: new Date() }).where(and(eq(t.account.userId, id), eq(t.account.providerId, "credential"))).returning({ id: t.account.id });
      if (!changed.length) await tx.insert(t.account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
      // Con clave nueva se cierran las sesiones abiertas, menos la de quien la está cambiando.
      await tx.delete(t.session).where(and(eq(t.session.userId, id), current ? ne(t.session.token, current) : undefined));
    });
    await audit({ type: "user", id: admin.id }, "user.update", { type: "user", id }, { role: self ? undefined : role, password: Boolean(password) }, await ipHash());
    revalidatePath("/admin/configuracion");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteUserAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "user", async (id, me) => {
    if (id === me) throw new Error("No puede borrar su propio usuario.");
    await db.delete(t.user).where(eq(t.user.id, id));
  }, z.string().min(1).max(64));
}

export async function setUserStatusAction(fd: FormData) {
  const admin = await assertRole("admin");
  const id = z.string().min(1).parse(fd.get("id"));
  if (id === admin.id) return; // nadie se desactiva / degrada a sí mismo
  const active = fd.get("active") === "true";
  const role = fd.get("role") ? (z.enum(["admin", "vendedor", "lector"]).parse(fd.get("role")) as Role) : undefined;
  await db.update(t.user).set({ active, ...(role ? { role } : {}) }).where(eq(t.user.id, id));
  if (!active) await db.delete(t.session).where(eq(t.session.userId, id)); // cierra sus sesiones
  await audit({ type: "user", id: admin.id }, "user.update", { type: "user", id }, { active, role }, await ipHash());
  revalidatePath("/admin/configuracion");
}

/* ─────────────── Sitio web (contenido publicado) ─────────────── */

/** Convierte claves "a.b.0.c" de un formulario en un objeto anidado (con arreglos). */
function unflatten(fd: FormData) {
  const root: Record<string, unknown> = {};
  for (const [k, raw] of fd.entries()) {
    if (k.startsWith("$") || typeof raw !== "string") continue;
    const parts = k.split(".");
    let node = root as Record<string, unknown>;
    parts.forEach((p, i) => {
      if (i === parts.length - 1) node[p] = raw;
      else node = (node[p] ??= {}) as Record<string, unknown>;
    });
  }
  const toArrays = (v: unknown): unknown => {
    if (!v || typeof v !== "object") return v;
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    const mapped = Object.fromEntries(keys.map((k) => [k, toArrays(o[k])]));
    return keys.length && keys.every((k) => /^\d+$/.test(k)) ? keys.sort((a, b) => +a - +b).map((k) => mapped[k]) : mapped;
  };
  return toArrays(root) as Record<string, unknown>;
}

export async function saveSiteContentAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("admin");
    const data = unflatten(fd);
    const ann = (data.announcement ?? {}) as Record<string, unknown>;
    data.announcement = { ...ann, active: ann.active === "on" };
    const parsed = siteContentSchema.safeParse(data);
    if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
    await saveSiteContent(parsed.data, user.id);
    await audit({ type: "user", id: user.id }, "site.update", { type: "site", id: "site" }, {}, await ipHash());
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ─────────────── Dispositivos y lecturas ─────────────── */

export type ScanResult = {
  ok: boolean;
  error?: string;
  animal?: { id: string; name: string; slug: string; breed: string; status: string; photo: string | null; eid: string | null } | null;
};

/** Registra una lectura (chip, código, peso) y devuelve el bovino identificado, si existe. */
export async function scanAction(input: { value: string; raw?: string; kind: string; deviceId?: string | null }): Promise<ScanResult> {
  try {
    const user = await assertRole("lector");
    // Lectores sin vincular (modo teclado, cámara) llegan sin ID de base de datos.
    const deviceId = input.deviceId && uuid.safeParse(input.deviceId).success ? input.deviceId : null;
    const parsed = readingInput.safeParse({ ...input, deviceId });
    if (!parsed.success) return { ok: false, error: "Lectura inválida." };
    const kind = parsed.data.kind ?? "text";
    // Los pesos no identifican animales: solo se registran.
    const r = await svc.recordReading({ value: parsed.data.value, raw: parsed.data.raw, kind, deviceId, userId: user.id });
    const a = kind === "weight" ? null : r.animal;
    return { ok: true, animal: a ? { id: a.id, name: a.name, slug: a.slug, breed: a.breed, status: a.status, photo: a.photos[0] ?? null, eid: a.eid } : null };
  } catch (e) {
    return { ok: false, error: fail(e).error };
  }
}

export async function saveDeviceAction(input: unknown): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const user = await assertRole("vendedor");
    const parsed = deviceInput.safeParse(input);
    if (!parsed.success) return { ok: false, error: Object.values(zodErrors(parsed.error))[0] ?? "Revise los datos." };
    const [row] = await db
      .insert(t.devices)
      .values({ ...parsed.data, createdBy: user.id, lastSeenAt: new Date() })
      .returning({ id: t.devices.id });
    await audit({ type: "user", id: user.id }, "device.create", { type: "device", id: row.id }, { kind: parsed.data.kind, transport: parsed.data.transport }, await ipHash());
    revalidatePath("/admin", "layout");
    return { ok: true, id: row.id };
  } catch (e) {
    return { ok: false, error: fail(e).error };
  }
}

export async function renameDeviceAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const id = uuid.parse(fd.get("id"));
    const parsed = deviceInput.pick({ name: true }).safeParse(formToObject(fd));
    if (!parsed.success) return { error: "Revise los datos.", fields: zodErrors(parsed.error) };
    await db.update(t.devices).set(parsed.data).where(eq(t.devices.id, id));
    await audit({ type: "user", id: user.id }, "device.update", { type: "device", id }, {}, await ipHash());
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteDeviceAction(_: FormState, fd: FormData) {
  return remove("vendedor", fd, "device", async (id) => void (await db.delete(t.devices).where(eq(t.devices.id, id))));
}

export async function deleteReadingAction(_: FormState, fd: FormData) {
  return remove("admin", fd, "reading", async (id) => void (await db.delete(t.deviceReadings).where(eq(t.deviceReadings.id, id))));
}
