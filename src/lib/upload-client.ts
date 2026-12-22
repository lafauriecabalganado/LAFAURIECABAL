/** Sube un archivo al CRM con progreso real (XMLHttpRequest permite medir el envío). */
import type { MediaKind } from "./media";

export type UploadResult = { url: string; kind: MediaKind; size: number };

export function uploadFile(file: File, opts: { kind?: MediaKind; onProgress?: (p: number) => void; signal?: AbortSignal } = {}) {
  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/upload${opts.kind ? `?kind=${opts.kind}` : ""}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      const body = xhr.response as { url?: string; kind?: MediaKind; size?: number; error?: string } | null;
      if (xhr.status === 201 && body?.url) resolve({ url: body.url, kind: body.kind!, size: body.size ?? file.size });
      else reject(new Error(body?.error ?? `Error al subir (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Sin conexión. Intente de nuevo."));
    xhr.onabort = () => reject(new Error("Subida cancelada."));
    opts.signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
}

export const formatBytes = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
