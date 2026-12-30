"use server";
/** Acciones de sanidad, laboratorio y banco genético. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import type { FormState } from "@/app/admin/actions";
import { eventInput, eventsInput, firstUnits, jobInput, lotInput, moveInput, tankInput, transferInput } from "@/lib/ranch-validation";
import { formToObject, zodErrors } from "@/lib/validation";
import { editIdOf, fail, ipHash, remove, uuid } from "@/server/action-kit";
import { audit } from "@/server/audit";
import * as bank from "@/server/bank";
import * as herd from "@/server/herd";
import * as lab from "@/server/lab";
import { assertRole } from "@/server/session";

const invalid = (e: z.ZodError): FormState => ({ error: "Revise los campos marcados.", fields: zodErrors(e) });
const log = async (userId: string, action: string, type: string, id: string, meta: Record<string, unknown> = {}) => audit({ type: "user", id: userId }, action, { type, id }, meta, await ipHash());
/** El menú muestra cuántos pendientes hay: cualquier fecha que cambie lo actualiza. */
const refresh = () => revalidatePath("/admin", "layout");

/* ─────────────── Sanidad y pesajes ─────────────── */

export async function addEventsAction(_: FormState, fd: FormData): Promise<FormState> {
  let n = 0;
  try {
    const user = await assertRole("vendedor");
    let animals: unknown = [];
    try { animals = JSON.parse(String(fd.get("animals") ?? "[]")); } catch { /* queda vacío y lo explica la validación */ }
    const parsed = eventsInput.safeParse({ ...formToObject(fd), animals });
    if (!parsed.success) return invalid(parsed.error);
    n = await herd.addEvents(parsed.data, user.id);
    await log(user.id, "herd.create", "animal_event", parsed.data.kind, { animals: n, date: parsed.data.date });
    refresh();
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/sanidad?guardado=${n}`);
}
export async function updateEventAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const id = uuid.parse(fd.get("id"));
    const parsed = eventInput.safeParse(formToObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    await herd.updateEvent(id, parsed.data);
    await log(user.id, "herd.update", "animal_event", id);
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
export async function deleteEventAction(_: FormState, fd: FormData) { return remove("vendedor", fd, "animal_event", herd.deleteEvent); }
export async function eventDoneAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const id = uuid.parse(fd.get("id"));
    await herd.setEventsDone(id);
    await log(user.id, "herd.done", "animal_event", id);
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ─────────────── Laboratorio ─────────────── */

export async function saveJobAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = jobInput.safeParse(formToObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    id = (await lab.saveJob(parsed.data, user.id, editId)).id;
    await log(user.id, editId ? "lab.update" : "lab.create", "lab_job", id, { kind: parsed.data.kind, status: parsed.data.status });
    refresh();
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/laboratorio/${id}`);
}
export async function deleteJobAction(_: FormState, fd: FormData) { return remove("admin", fd, "lab_job", lab.deleteJob); }

export async function saveTransferAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const jobId = uuid.parse(fd.get("jobId"));
    const parsed = transferInput.safeParse(formToObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    const row = await lab.saveTransfer(jobId, parsed.data, editId);
    await log(user.id, editId ? "transfer.update" : "transfer.create", "lab_transfer", row.id, { result: row.result });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
export async function deleteTransferAction(_: FormState, fd: FormData) { return remove("vendedor", fd, "lab_transfer", lab.deleteTransfer); }

/* ─────────────── Banco genético ─────────────── */

export async function saveTankAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = tankInput.safeParse(formToObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    const row = await bank.saveTank(parsed.data, editId);
    await log(user.id, editId ? "tank.update" : "tank.create", "tank", row.id, { name: row.name });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
export async function deleteTankAction(_: FormState, fd: FormData) { return remove("admin", fd, "tank", bank.deleteTank); }

export async function saveLotAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const editId = editIdOf(fd);
    const parsed = lotInput.safeParse(formToObject(fd));
    const units = editId ? null : firstUnits.safeParse(fd.get("units"));
    if (!parsed.success || (units && !units.success)) return { error: "Revise los campos marcados.", fields: { ...(parsed.error && zodErrors(parsed.error)), ...(units?.error && { units: units.error.issues[0].message }) } };
    const row = editId ? await bank.updateLot(editId, parsed.data) : await bank.createLot(parsed.data, units!.data!, user.id);
    await log(user.id, editId ? "lot.update" : "lot.create", "lot", row.id, { label: row.label, units: row.units });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
export async function deleteLotAction(_: FormState, fd: FormData) { return remove("admin", fd, "lot", bank.deleteLot); }

export async function addMoveAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const user = await assertRole("vendedor");
    const parsed = moveInput.safeParse(formToObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    const r = await bank.addMove(parsed.data, user.id);
    await log(user.id, "lot.move", "lot", parsed.data.lotId, { reason: parsed.data.reason, units: parsed.data.units, left: r.units });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
