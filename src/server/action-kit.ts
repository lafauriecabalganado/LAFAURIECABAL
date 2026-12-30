import "server-only";
/** Piezas comunes de las acciones del CRM: errores en palabras claras, permisos al borrar y auditoría. */
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/admin/actions";
import { clientIp, hashIp } from "@/lib/crypto";
import { audit } from "./audit";
import { assertRole, AuthError, type Role } from "./session";

export async function ipHash() {
  return hashIp(clientIp(await headers()));
}

export function fail(e: unknown): FormState {
  if (e instanceof AuthError) return { error: e.message };
  // Drizzle envuelve el error de la base de datos en `cause`.
  if (e instanceof Error && /unique|duplicate/i.test(`${e.message} ${(e.cause as Error | undefined)?.message ?? ""}`)) return { error: "Ya existe un registro con ese identificador (registro / documento)." };
  if (e instanceof Error && e.message.length < 200 && !/sql|postgres|relation|failed query/i.test(e.message)) return { error: e.message };
  console.error("[admin]", e);
  return { error: "No se pudo completar la operación." };
}

export const uuid = z.string().uuid();
export const editIdOf = (fd: FormData) => {
  const v = fd.get("id");
  return typeof v === "string" && v ? uuid.parse(v) : undefined;
};

/** Borra un registro: permiso, auditoría y regreso. `run` puede devolver un aviso para mostrar en vez de cerrar. */
export async function remove(min: Role, fd: FormData, type: string, run: (id: string, userId: string) => Promise<string | void>, ids: z.ZodType<string> = uuid): Promise<FormState> {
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
