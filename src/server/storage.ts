import "server-only";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { LIMITS, MEDIA_EXT, MEDIA_TYPES, sniff, type MediaExt, type MediaKind } from "@/lib/media";

/**
 * Almacenamiento de fotos y videos en Supabase Storage (producción).
 * Sin SUPABASE_URL + SUPABASE_SECRET_KEY la app guarda en disco local (desarrollo).
 *
 * Flujo: el servidor valida y firma → el navegador sube DIRECTO a Supabase (sin pasar por
 * Vercel, que limita el cuerpo a 4,5 MB) → el servidor confirma leyendo la firma binaria real
 * y borra el archivo si no coincide.
 */
const url = () => process.env.SUPABASE_URL?.replace(/\/$/, "");
const secret = () => process.env.SUPABASE_SECRET_KEY;
export const BUCKET = process.env.SUPABASE_BUCKET ?? "media";

export const remoteStorage = () => !!(url() && secret());
/** Límite por archivo del proyecto de Supabase (plan gratuito: 50 MB). */
export const remoteMaxBytes = () => Math.max(1, Number(process.env.SUPABASE_MAX_FILE_MB ?? 50)) * 1024 * 1024;

const g = globalThis as unknown as { __lfcSb?: SupabaseClient; __lfcBucket?: Promise<void> };
const sb = () => (g.__lfcSb ??= createClient(url()!, secret()!, { auth: { persistSession: false, autoRefreshToken: false } }));

/** Crea el bucket público la primera vez (idempotente). */
function ensureBucket() {
  return (g.__lfcBucket ??= (async () => {
    const { data } = await sb().storage.getBucket(BUCKET);
    if (data) return;
    const { error } = await sb().storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: Math.min(LIMITS.video, remoteMaxBytes()),
      allowedMimeTypes: Object.values(MEDIA_TYPES),
    });
    if (error && !/already exists/i.test(error.message)) {
      g.__lfcBucket = undefined;
      throw error;
    }
  })());
}

const PATH = new RegExp(`^(image|video)s/[0-9a-f-]{36}\\.(${MEDIA_EXT.join("|")})$`);
export const publicUrl = (path: string) => `${url()}/storage/v1/object/public/${BUCKET}/${path}`;

const extOf = (type: string) => (Object.entries(MEDIA_TYPES).find(([, t]) => t === type)?.[0] ?? null) as MediaExt | null;
const kindOf = (ext: MediaExt): MediaKind => (["mp4", "webm", "mov"].includes(ext) ? "video" : "image");
const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

export type SignResult = { ok: true; uploadUrl: string; path: string } | { ok: false; error: string; status: number };

export async function signUpload(input: { type: string; size: number; want: MediaKind | null }): Promise<SignResult> {
  const ext = extOf(input.type);
  if (!ext) return { ok: false, status: 415, error: "Formato no permitido. Fotos: JPG, PNG, WebP, AVIF. Videos: MP4, MOV, WebM." };
  const kind = kindOf(ext);
  if (input.want && input.want !== kind) return { ok: false, status: 415, error: input.want === "video" ? "Ese archivo no es un video." : "Ese archivo no es una imagen." };
  const max = Math.min(LIMITS[kind], remoteMaxBytes());
  if (!Number.isFinite(input.size) || input.size <= 0) return { ok: false, status: 400, error: "Archivo vacío." };
  if (input.size > max) return { ok: false, status: 413, error: `Máximo ${mb(max)} por ${kind === "video" ? "video" : "foto"}.` };

  await ensureBucket();
  const path = `${kind}s/${randomUUID()}.${ext}`;
  const { data, error } = await sb().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, status: 502, error: "No se pudo preparar la subida. Intente de nuevo." };
  return { ok: true, uploadUrl: data.signedUrl, path };
}

export type ConfirmResult = { ok: true; url: string; kind: MediaKind; size: number } | { ok: false; error: string; status: number };

/** Verifica lo que realmente se subió (firma binaria y tamaño). Si no es válido, lo borra. */
export async function confirmUpload(path: string, want: MediaKind | null): Promise<ConfirmResult> {
  if (!PATH.test(path)) return { ok: false, status: 400, error: "Archivo no válido." };
  const declared = kindOf(path.split(".").pop() as MediaExt);
  const reject = async (error: string, status = 415): Promise<ConfirmResult> => {
    await sb().storage.from(BUCKET).remove([path]).catch(() => {});
    return { ok: false, status, error };
  };

  const res = await fetch(publicUrl(path), { headers: { Range: "bytes=0-31" }, cache: "no-store" });
  if (!res.ok) return { ok: false, status: 404, error: "La subida no se completó. Intente de nuevo." };
  const head = new Uint8Array(await res.arrayBuffer());
  const total = Number(res.headers.get("content-range")?.split("/")[1] ?? res.headers.get("content-length") ?? 0);
  const real = sniff(head);
  if (!real || real.kind !== declared || (want && want !== real.kind)) return reject("El contenido del archivo no coincide con su formato.");
  if (total > Math.min(LIMITS[real.kind], remoteMaxBytes())) return reject("El archivo supera el tamaño permitido.", 413);
  return { ok: true, url: publicUrl(path), kind: real.kind, size: total };
}
