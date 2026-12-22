/**
 * Sube un archivo al CRM con progreso real (XMLHttpRequest permite medir el envío).
 * Producción: pide una URL firmada, sube directo a Supabase Storage y confirma.
 * Desarrollo: envía el archivo al servidor, que lo guarda en disco.
 */
import type { MediaKind } from "./media";

export type UploadResult = { url: string; kind: MediaKind; size: number };
type Opts = { kind?: MediaKind; onProgress?: (p: number) => void; signal?: AbortSignal };

const endpoint = (kind?: MediaKind) => `/api/admin/upload${kind ? `?kind=${kind}` : ""}`;

async function api<T>(kind: MediaKind | undefined, body: object, signal?: AbortSignal) {
  const res = await fetch(endpoint(kind), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }).catch(() => {
    throw new Error("Sin conexión. Intente de nuevo.");
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Error al subir (${res.status}).`);
  return data;
}

function send(method: "POST" | "PUT", url: string, body: XMLHttpRequestBodyInit, headers: Record<string, string>, opts: Opts) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response });
    xhr.onerror = () => reject(new Error("Sin conexión. Intente de nuevo."));
    xhr.onabort = () => reject(new Error("Subida cancelada."));
    opts.signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

export async function uploadFile(file: File, opts: Opts = {}): Promise<UploadResult> {
  const sign = await api<{ mode: "local" | "signed"; uploadUrl?: string; path?: string }>(
    opts.kind,
    { action: "sign", type: file.type, size: file.size },
    opts.signal,
  );

  if (sign.mode === "signed" && sign.uploadUrl && sign.path) {
    const form = new FormData();
    form.append("cacheControl", "31536000");
    form.append("", file);
    const up = await send("PUT", sign.uploadUrl, form, { "x-upsert": "false" }, opts);
    if (up.status < 200 || up.status >= 300) {
      const msg = (up.body as { message?: string } | null)?.message ?? "";
      throw new Error(/size|large/i.test(msg) ? "El archivo supera el tamaño permitido." : `Error al subir (${up.status}).`);
    }
    opts.onProgress?.(1);
    return api<UploadResult>(opts.kind, { action: "confirm", path: sign.path }, opts.signal);
  }

  const res = await send("POST", endpoint(opts.kind), file, { "Content-Type": file.type || "application/octet-stream" }, opts);
  const body = res.body as { url?: string; kind?: MediaKind; size?: number; error?: string } | null;
  if (res.status === 201 && body?.url) return { url: body.url, kind: body.kind!, size: body.size ?? file.size };
  throw new Error(body?.error ?? `Error al subir (${res.status}).`);
}

export const formatBytes = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
