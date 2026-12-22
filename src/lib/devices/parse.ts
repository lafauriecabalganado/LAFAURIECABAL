/**
 * Interpretación de lo que envían los lectores.
 * Chips ganaderos (ISO 11784/11785, FDX-B / HDX): 15 dígitos = 3 de país (ISO 3166, Colombia = 170)
 * o de fabricante (900–998) + 12 del número nacional. Cada marca los envía con formatos distintos:
 *   "982 000123456789", "982000123456789", "LA 982 000123456789", "170_000123456789", "R982000123456789\r\n"…
 */
export type ReadingKind = "eid" | "barcode" | "weight" | "text";
export type Reading = { kind: ReadingKind; value: string; raw: string; display: string };

const EID_RE = /(?<!\d)(\d{3})[\s_.\-:]?(\d{3})[\s_.\-:]?(\d{9})(?!\d)/;

export function parseEid(text: string): string | null {
  const m = EID_RE.exec(text);
  return m ? m[1] + m[2] + m[3] : null;
}

export function normalizeEid(v: string): string {
  return parseEid(v) ?? v.replace(/\D/g, "");
}

export function formatEid(eid: string) {
  return eid.length === 15 ? `${eid.slice(0, 3)} ${eid.slice(3, 6)} ${eid.slice(6)}` : eid;
}

export function eidCountry(eid: string): string | null {
  const c = Number(eid.slice(0, 3));
  if (c === 170) return "Colombia";
  if (c === 76) return "Brasil";
  if (c === 840) return "EE. UU.";
  if (c >= 900 && c <= 998) return "Código de fabricante";
  return null;
}

/** Peso desde básculas: "  452.5 kg", "W:0452.5", "ST,GS,+00452.5kg". */
export function parseWeight(text: string): number | null {
  const m = /([+-]?\d{1,7}(?:[.,]\d{1,3})?)\s*(kg|lb)?/i.exec(text.replace(/^[^\d+-]*/, ""));
  if (!m) return null;
  let n = Number(m[1].replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > 5000) return null;
  if (m[2]?.toLowerCase() === "lb") n = Math.round(n * 0.4536 * 10) / 10;
  return n;
}

const clean = (s: string) => s.replace(/[\x00-\x1f\x7f]/g, "").trim();

/** Convierte una línea cruda en una lectura según el tipo de dispositivo. */
export function interpret(raw: string, hint: "rfid" | "barcode" | "scale" | "nfc" | "auto" = "auto"): Reading | null {
  const line = clean(raw);
  if (!line) return null;
  if (hint === "scale") {
    const w = parseWeight(line);
    return w == null ? null : { kind: "weight", value: String(w), raw: line, display: `${w} kg` };
  }
  if (hint !== "barcode") {
    const eid = parseEid(line);
    if (eid) return { kind: "eid", value: eid, raw: line, display: formatEid(eid) };
    if (hint === "rfid") return { kind: "text", value: line, raw: line, display: line };
  }
  return { kind: hint === "nfc" ? "text" : "barcode", value: line.slice(0, 200), raw: line, display: line.slice(0, 60) };
}

/** Une fragmentos (Bluetooth/serie llegan en trozos) y emite líneas completas. */
export function lineSplitter(onLine: (l: string) => void, idleMs = 120) {
  let buf = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (buf.trim()) onLine(buf);
    buf = "";
  };
  return (chunk: string) => {
    buf += chunk;
    const parts = buf.split(/\r\n|\r|\n|\x03|\x04/);
    buf = parts.pop() ?? "";
    for (const p of parts) if (p.trim()) onLine(p);
    clearTimeout(timer);
    // Algunos lectores no envían fin de línea: se cierra la lectura tras un silencio corto.
    if (buf) timer = setTimeout(flush, idleMs);
  };
}
