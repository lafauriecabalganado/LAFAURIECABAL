"use server";
import { cookies, headers } from "next/headers";
import { clientIp, hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { donorInput, formToObject, inquiryInput, zodErrors } from "@/lib/validation";
import { audit } from "@/server/audit";
import { REF_COOKIE } from "@/lib/referral";
import { findActiveAgentByCode } from "@/server/agents";
import { createInquiry, listBreeds } from "@/server/services";

export type InquiryState = { ok?: boolean; error?: string; fields?: Record<string, string> };

const TOO_MANY = "Ha enviado varias solicitudes seguidas. Intente de nuevo en unos minutos.";

/** Límite por visitante: 40 intentos y 5 envíos válidos cada 10 minutos (corregir un campo no gasta envíos). */
async function guard() {
  const ipHash = hashIp(clientIp(await headers()));
  return {
    ipHash,
    canTry: rateLimit(`inquiry-try:${ipHash}`, 40, 10 * 60_000).ok,
    canSend: () => rateLimit(`inquiry:${ipHash}`, 5, 10 * 60_000).ok,
  };
}

/** Si llegó por el link de un comisionista, la consulta queda a su nombre. */
async function referrer() {
  const ref = (await cookies()).get(REF_COOKIE)?.value;
  return ref && /^[a-z0-9-]{3,24}$/.test(ref) ? await findActiveAgentByCode(ref) : null;
}

/** Formulario público de contacto / interés en un ejemplar. */
export async function submitInquiry(_prev: InquiryState, fd: FormData): Promise<InquiryState> {
  const g = await guard();
  if (!g.canTry) return { error: TOO_MANY };
  const parsed = inquiryInput.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
  // Trampa anti-bots: si el campo oculto viene lleno, fingimos éxito sin guardar.
  if (parsed.data.website) return { ok: true };
  if (!g.canSend()) return { error: TOO_MANY };
  const row = await createInquiry(parsed.data, (await referrer())?.id ?? null);
  await audit({ type: "public" }, "inquiry.create", { type: "inquiry", id: row.id }, { animalId: row.animalId, agentId: row.agentId }, g.ipHash);
  return { ok: true };
}

/** Otra finca ofrece su donadora. Llega a la bandeja de consultas; nada se publica solo. */
export async function submitDonor(_prev: InquiryState, fd: FormData): Promise<InquiryState> {
  const g = await guard();
  if (!g.canTry) return { error: TOO_MANY };
  const parsed = donorInput.safeParse(formToObject(fd));
  if (!parsed.success) return { error: "Revise los campos marcados.", fields: zodErrors(parsed.error) };
  const { website, message, animalName, breedId, otherBreed, goal, purpose, registration, number, birthDate, ...person } = parsed.data;
  if (website) return { ok: true };
  const breed = breedId === "otra" ? null : (await listBreeds()).find((b) => b.id === breedId);
  if (breedId !== "otra" && !breed) return { error: "Revise los campos marcados.", fields: { breedId: "Elija la raza" } };
  if (!g.canSend()) return { error: TOO_MANY };
  const row = await createInquiry({ ...person, message: message ?? "Sin comentarios adicionales.", animalId: null, service: null }, (await referrer())?.id ?? null, {
    kind: "donadora",
    details: { animalName, breedId: breed?.id ?? null, breedName: breed?.name ?? otherBreed!, goal, purpose, registration, number, birthDate },
  });
  await audit({ type: "public" }, "inquiry.create", { type: "inquiry", id: row.id }, { kind: "donadora", agentId: row.agentId }, g.ipHash);
  return { ok: true };
}
