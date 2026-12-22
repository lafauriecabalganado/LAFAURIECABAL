import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { openAccess } from "@/lib/open-access";
import { db } from "@/db";
import { user as users } from "@/db/schema";

export type Role = "admin" | "vendedor" | "lector";
export type CurrentUser = { id: string; name: string; email: string; role: Role };

const rank: Record<Role, number> = { lector: 1, vendedor: 2, admin: 3 };

/** Lee y valida la sesión una sola vez por petición (memoizado). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (openAccess) return openAccessUser();
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s) return null;
  const u = s.user as typeof s.user & { role?: Role; active?: boolean };
  if (u.active === false) return null;
  return { id: u.id, name: u.name, email: u.email, role: (u.role ?? "lector") as Role };
});

/** Para páginas: redirige al login si no hay sesión o el rol no alcanza. */
export async function requireUser(min: Role = "lector") {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (rank[u.role] < rank[min]) redirect("/admin?denegado=1");
  return u;
}

export class AuthError extends Error {}

/** Para Server Actions: lanza error en vez de redirigir. */
export async function assertRole(min: Role) {
  const u = await getCurrentUser();
  if (!u) throw new AuthError("Sesión expirada. Inicie sesión de nuevo.");
  if (rank[u.role] < rank[min]) throw new AuthError("No tiene permisos para esta acción.");
  return u;
}

export const hasRole = (u: CurrentUser | null, min: Role) => !!u && rank[u.role] >= rank[min];

/** Con acceso libre se entra como el primer administrador activo (así la auditoría sigue registrando a alguien). */
async function openAccessUser(): Promise<CurrentUser | null> {
  const [u] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(and(eq(users.role, "admin"), eq(users.active, true)))
    .orderBy(asc(users.createdAt))
    .limit(1);
  return u ? { ...u, role: u.role as Role } : null;
}
