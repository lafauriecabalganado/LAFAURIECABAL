import "server-only";
import { db, t } from "@/db";

export type Actor = { type: "user" | "api_key" | "system" | "public"; id?: string | null };

export async function audit(
  actor: Actor,
  action: string,
  entity?: { type: string; id?: string | null },
  metadata: Record<string, unknown> = {},
  ipHash?: string | null,
) {
  try {
    await db.insert(t.auditLogs).values({
      actorType: actor.type,
      actorId: actor.id ?? null,
      action,
      entity: entity?.type,
      entityId: entity?.id ?? null,
      metadata,
      ipHash: ipHash ?? null,
    });
  } catch (e) {
    // La auditoría nunca debe tumbar la operación de negocio, pero sí quedar en logs.
    console.error("[audit] no se pudo registrar", action, e);
  }
}
