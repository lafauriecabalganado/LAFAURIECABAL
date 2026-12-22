/** Formatos de medios aceptados. Se reconocen por su firma binaria (magic bytes), nunca por la extensión. */
export type MediaKind = "image" | "video";
export const MEDIA_EXT = ["jpg", "png", "webp", "avif", "mp4", "webm", "mov"] as const;
export type MediaExt = (typeof MEDIA_EXT)[number];

export const MEDIA_TYPES: Record<MediaExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

export const LIMITS = { image: 15 * 1024 * 1024, video: 300 * 1024 * 1024 };
export const ACCEPT = { image: "image/jpeg,image/png,image/webp,image/avif", video: "video/mp4,video/webm,video/quicktime" };

export const isVideoUrl = (u: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(u);
export const UPLOAD_NAME = /^([0-9a-f-]{36})\.(jpg|png|webp|avif|mp4|webm|mov)$/;

/** Identifica el formato con los primeros 16 bytes. */
export function sniff(b: Uint8Array): { ext: MediaExt; kind: MediaKind } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", kind: "image" };
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return { ext: "png", kind: "image" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", kind: "image" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", kind: "video" };
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return { ext: "avif", kind: "image" };
    if (brand === "qt  ") return { ext: "mov", kind: "video" };
    // isom, iso2, mp41, mp42, avc1, M4V, dash, 3gp…: contenedor MP4
    if (/^(iso\d|isom|mp4\d|avc1|M4V |M4VH|dash|3gp\d|3g2\w|mmp4|MSNV|f4v )$/.test(brand)) return { ext: "mp4", kind: "video" };
  }
  return null;
}
