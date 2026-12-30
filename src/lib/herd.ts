/** Sanidad y pesajes: qué se puede anotar de cada animal. */
export const eventKinds = {
  peso: "Pesaje",
  vacuna: "Vacuna",
  desparasitacion: "Desparasitación",
  tratamiento: "Tratamiento",
  examen: "Examen o prueba",
  otro: "Otro",
} as const;
export type EventKind = keyof typeof eventKinds;
export const eventKindKeys = Object.keys(eventKinds) as [EventKind, ...EventKind[]];
export const isEventKind = (v: unknown): v is EventKind => typeof v === "string" && Object.hasOwn(eventKinds, v);

export const examResults = { pendiente: "Resultado pendiente", negativo: "Negativo", positivo: "Positivo" } as const;
export type ExamResult = keyof typeof examResults;
export const examResultKeys = Object.keys(examResults) as [ExamResult, ...ExamResult[]];

/** Ganancia diaria entre dos pesajes, en gramos. */
export function dailyGain(a: { date: string; kg: number }, b: { date: string; kg: number }) {
  const days = Math.round((Date.parse(b.date) - Date.parse(a.date)) / 86_400_000);
  return days > 0 ? Math.round(((b.kg - a.kg) * 1000) / days) : null;
}
