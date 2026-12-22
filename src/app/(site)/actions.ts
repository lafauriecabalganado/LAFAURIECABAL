"use server";
import { cookies, headers } from "next/headers";
import { clientIp, hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { formToObject, inquiryInput, zodErrors } from "@/lib/validation";
import { audit } from "@/server/audit";
import { REF_COOKIE } from "@/lib/referral";
import { findActiveAgentByCode } from "@/server/agents";
import { createInquiry } from "@/server/services";

export type InquiryState = { ok?: boolean; error?: string; fields?: Record<string, string> };

/** Formulario público de contacto / interés en un ejemplar. */
export async function submitInquiry(_prev: InquiryState, fd: FormData): Promise<InquiryState> {
  const ipHash = hashIp(clientIp(await headers()));
  const rl = rateLimit(`inquiry:${ipHash}`, 5, 10 * 60_000);
  if (!rl.ok) return { error: "Ha enviado varias solicitudes seguidas. Intente de nuevo en unos minutos." };

  const parsed = inquiryInput.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
  // Trampa anti-bots: si el campo oculto viene lleno, fingimos éxito sin guardar.
  if (parsed.data.website) return { ok: true };

  // Atribución: si llegó por el link de un comisionista, la consulta queda a su nombre.
  const ref = (await cookies()).get(REF_COOKIE)?.value;
  const agent = ref && /^[a-z0-9-]{3,24}$/.test(ref) ? await findActiveAgentByCode(ref) : null;
  const row = await createInquiry(parsed.data, agent?.id ?? null);
  await audit({ type: "public" }, "inquiry.create", { type: "inquiry", id: row.id }, { animalId: row.animalId, agentId: row.agentId }, ipHash);
  return { ok: true };
}
