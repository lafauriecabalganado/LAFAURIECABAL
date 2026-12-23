import type { RangeUnit } from "@/lib/analytics-ranges";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const OFFSET = 5 * 3_600_000;

/** Hora de Colombia (UTC-5 fijo), igual en servidor y navegador. */
const parts = (ms: number) => {
  const d = new Date(ms - OFFSET);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear(), hour: d.getUTCHours(), dow: DAYS[(d.getUTCDay() + 6) % 7] };
};
export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "a. m." : "p. m."}`;

export function tickLabel(ms: number, unit: RangeUnit) {
  const p = parts(ms);
  return unit === "hour" ? hourLabel(p.hour) : `${p.day} ${p.month}`;
}
export function fullLabel(ms: number, unit: RangeUnit) {
  const p = parts(ms);
  if (unit === "hour") return `${p.day} ${p.month}, ${hourLabel(p.hour)}`;
  if (unit === "week") return `Semana del ${p.day} ${p.month} ${p.year}`;
  return `${p.dow} ${p.day} ${p.month}`;
}
export const isoLabel = (ms: number) => new Date(ms - OFFSET).toISOString().slice(0, 16).replace("T", " ");
export const slotLabel = (slot: number) => `${hourLabel(slot * 2)} – ${hourLabel((slot * 2 + 2) % 24)}`;
