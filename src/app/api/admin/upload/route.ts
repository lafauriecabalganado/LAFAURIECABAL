import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import { once } from "node:events";
import path from "node:path";
import { LIMITS, sniff, type MediaKind } from "@/lib/media";
import { getCurrentUser, hasRole } from "@/server/session";
import { confirmUpload, remoteStorage, signUpload } from "@/server/storage";

/**
 * Subida de fotos y videos del CRM.
 * El cuerpo se escribe a disco a medida que llega (streaming), sin cargar el archivo en memoria.
 * Controles: sesión con rol vendedor+, mismo origen (CSRF), tipo por firma binaria, límite de tamaño, nombre aleatorio.
 */
export const runtime = "nodejs";

const uploadDir = () => /*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? path.join(process.cwd(), ".data", "uploads");
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  // 1. Mismo origen: evita que otro sitio suba archivos con la sesión del usuario.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return json({ error: "Origen no permitido." }, 403);

  // 2. Sesión y permisos.
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sesión expirada." }, 401);
  if (!hasRole(user, "vendedor")) return json({ error: "Sin permiso para subir archivos." }, 403);

  const want = new URL(req.url).searchParams.get("kind") as MediaKind | null;

  // 3. Producción (Supabase Storage): firmar la subida directa o confirmarla.
  if (req.headers.get("content-type")?.startsWith("application/json")) {
    if (!remoteStorage()) return json({ mode: "local" });
    const body = (await req.json().catch(() => null)) as { action?: string; type?: string; size?: number; path?: string } | null;
    if (body?.action === "sign") {
      const r = await signUpload({ type: String(body.type ?? ""), size: Number(body.size), want });
      return r.ok ? json({ mode: "signed", uploadUrl: r.uploadUrl, path: r.path }) : json({ error: r.error }, r.status);
    }
    if (body?.action === "confirm") {
      const r = await confirmUpload(String(body.path ?? ""), want);
      return r.ok ? json({ url: r.url, kind: r.kind, size: r.size }, 201) : json({ error: r.error }, r.status);
    }
    return json({ error: "Solicitud no válida." }, 400);
  }
  if (remoteStorage()) return json({ error: "Use la subida directa." }, 400);

  // 4. Desarrollo: el archivo llega en el cuerpo y se guarda en disco.
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > LIMITS.video) return json({ error: "El archivo supera 300 MB." }, 413);
  if (!req.body) return json({ error: "Archivo vacío." }, 400);

  await mkdir(uploadDir(), { recursive: true });
  const reader = req.body.getReader();
  let head = new Uint8Array(0);
  let kind: MediaKind | null = null;
  let ext = "";
  let file = "";
  let out: ReturnType<typeof createWriteStream> | null = null;
  let size = 0;
  const pending: Uint8Array[] = [];

  const abort = async (msg: string, status: number) => {
    await reader.cancel().catch(() => {});
    if (out) {
      out.destroy();
      await unlink(path.join(/*turbopackIgnore: true*/ uploadDir(), file)).catch(() => {});
    }
    return json({ error: msg }, status);
  };

  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;

      if (!out) {
        // Se esperan los primeros 16 bytes para reconocer el formato.
        pending.push(value);
        head = new Uint8Array([...head, ...value.subarray(0, 16 - head.length)]);
        if (head.length < 16) continue;
        const t = sniff(head);
        if (!t) return abort("Formato no permitido. Fotos: JPG, PNG, WebP, AVIF. Videos: MP4, MOV, WebM.", 415);
        if (want && want !== t.kind) return abort(want === "video" ? "Ese archivo no es un video." : "Ese archivo no es una imagen.", 415);
        kind = t.kind;
        ext = t.ext;
        file = `${randomUUID()}.${ext}`;
        out = createWriteStream(path.join(/*turbopackIgnore: true*/ uploadDir(), file), { mode: 0o644 });
        for (const c of pending.splice(0)) if (!out.write(c)) await once(out, "drain");
      } else if (!out.write(value)) {
        await once(out, "drain");
      }

      if (kind && size > LIMITS[kind]) return abort(kind === "video" ? "Máximo 300 MB por video." : "Máximo 15 MB por foto.", 413);
    }
    if (!out || !kind) return json({ error: "Archivo vacío o incompleto." }, 400);
    out.end();
    await once(out, "finish");
    return json({ url: `/uploads/${file}`, kind, size }, 201);
  } catch {
    return abort("La subida se interrumpió. Intente de nuevo.", 400);
  }
}
