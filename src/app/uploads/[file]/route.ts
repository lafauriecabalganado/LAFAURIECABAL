import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { MEDIA_TYPES, UPLOAD_NAME, type MediaExt } from "@/lib/media";

/** Sirve fotos y videos subidos desde el almacenamiento local (en producción, use S3/R2 + CDN). */
const base = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'",
};

export async function GET(req: Request, ctx: RouteContext<"/uploads/[file]">) {
  const { file } = await ctx.params;
  const m = UPLOAD_NAME.exec(file);
  if (!m) return new Response("Not found", { status: 404 });
  const ext = m[2] as MediaExt;
  const full = path.join(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? path.join(process.cwd(), ".data", "uploads"), file);
  try {
    if (!["mp4", "webm", "mov"].includes(ext)) {
      return new Response(await readFile(full), { headers: { ...base, "Content-Type": MEDIA_TYPES[ext] } });
    }
    // Videos: soporte de rangos (Range) para adelantar, y obligatorio para reproducir en Safari / iPhone.
    const { size } = await stat(full);
    const type = MEDIA_TYPES[ext];
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : size - Number(range[2]);
      let end = range[1] && range[2] ? Number(range[2]) : size - 1;
      start = Math.max(0, start);
      end = Math.min(end, size - 1, start + 8 * 1024 * 1024 - 1);
      if (start >= size || start > end) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      }
      const stream = Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream;
      return new Response(stream, {
        status: 206,
        headers: { ...base, "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
      });
    }
    const stream = Readable.toWeb(createReadStream(full)) as ReadableStream;
    return new Response(stream, { headers: { ...base, "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": String(size) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
