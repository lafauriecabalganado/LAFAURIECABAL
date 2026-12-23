/** Rangos del panel de analítica. `step` es el tamaño de cada punto del gráfico. */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const RANGES = {
  "24h": { label: "24 h", long: "últimas 24 horas", unit: "hour", step: HOUR, points: 24 },
  "7d": { label: "7 días", long: "últimos 7 días", unit: "day", step: DAY, points: 7 },
  "30d": { label: "30 días", long: "últimos 30 días", unit: "day", step: DAY, points: 30 },
  "90d": { label: "90 días", long: "últimos 90 días", unit: "day", step: DAY, points: 90 },
  "12m": { label: "12 meses", long: "últimas 52 semanas", unit: "week", step: 7 * DAY, points: 52 },
} as const;
export type RangeKey = keyof typeof RANGES;
export type RangeUnit = (typeof RANGES)[RangeKey]["unit"];
export const isRange = (v: unknown): v is RangeKey => typeof v === "string" && Object.hasOwn(RANGES, v);

export const METRICS = {
  visitors: { label: "Visitantes", kind: "number", help: "Personas distintas" },
  sessions: { label: "Sesiones", kind: "number", help: "Visitas al sitio" },
  views: { label: "Páginas vistas", kind: "number", help: "Total de páginas abiertas" },
  engagement: { label: "Interacción", kind: "percent", help: "Sesiones de 10 s o más, con 2 o más páginas, o con envío de consulta" },
  duration: { label: "Duración media", kind: "duration", help: "Tiempo por sesión" },
  inquiries: { label: "Consultas", kind: "number", help: "Recibidas por el formulario, con o sin cookies" },
} as const;
export type MetricKey = keyof typeof METRICS;
export type MetricValues = Record<MetricKey, number>;

export function formatMetric(key: MetricKey, v: number) {
  const { kind } = METRICS[key];
  if (kind === "percent") return `${Math.round(v * 100)} %`;
  if (kind === "duration") {
    const s = Math.round(v);
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
  }
  return new Intl.NumberFormat("es-CO").format(Math.round(v));
}
