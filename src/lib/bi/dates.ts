/** Fechas "AAAA-MM-DD" como días calendario, sin zona horaria. */
const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(ms(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
export const monthOf = (d: string) => d.slice(0, 7);
/** Mueve una fecha n meses y la ajusta al último día si hace falta. */
export function addMonths(d: string, n: number) {
  const [y, m, day] = d.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return iso(Date.UTC(y, m - 1 + n, Math.min(day, last)));
}
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const monthLabel = (ym: string, long = false) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}${long || ym.endsWith("-01") ? ` ${long ? ym.slice(0, 4) : ym.slice(2, 4)}` : ""}`;
/** Los últimos n meses, el actual incluido. */
export const lastMonths = (today: string, n: number) => Array.from({ length: n }, (_, i) => monthOf(addMonths(`${monthOf(today)}-01`, i - n + 1)));

export const PERIODS = {
  mes: { label: "Este mes", versus: "el mes pasado a la misma fecha" },
  "90d": { label: "90 días", versus: "los 90 días anteriores" },
  anio: { label: "Este año", versus: "el año pasado a la misma fecha" },
  "12m": { label: "12 meses", versus: "los 12 meses anteriores" },
} as const;
export type PeriodKey = keyof typeof PERIODS;
export const isPeriod = (v: unknown): v is PeriodKey => typeof v === "string" && Object.hasOwn(PERIODS, v);

/** Rango del período (ambos extremos incluidos) y su equivalente anterior. */
export function periodRange(key: PeriodKey, today: string) {
  if (key === "mes" || key === "anio") {
    const from = key === "mes" ? `${monthOf(today)}-01` : `${today.slice(0, 4)}-01-01`;
    const back = key === "mes" ? -1 : -12;
    return { from, to: today, prevFrom: addMonths(from, back), prevTo: addMonths(today, back) };
  }
  if (key === "12m") {
    const from = addDays(addMonths(today, -12), 1);
    return { from, to: today, prevFrom: addMonths(from, -12), prevTo: addDays(from, -1) };
  }
  const from = addDays(today, -89);
  return { from, to: today, prevFrom: addDays(from, -90), prevTo: addDays(from, -1) };
}
export type Range = ReturnType<typeof periodRange>;
