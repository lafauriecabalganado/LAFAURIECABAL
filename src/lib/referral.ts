/** Atribución de comisionistas: compartido entre servidor y cliente (sin secretos). */
export const REF_COOKIE = "lfc_ref";
/** Días que dura la atribución desde que la persona entra por el link. */
export const REF_DAYS = 60;

export const bpsToPct = (bps: number) => bps / 100;
export const formatPct = (bps: number) =>
  `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(bps / 100)} %`;

/** Link del comisionista. Con `animal` lleva directo a la ficha del ejemplar. */
export function referralUrl(base: string, code: string, animalSlug?: string | null) {
  return `${base}/r/${code}${animalSlug ? `?a=${encodeURIComponent(animalSlug)}` : ""}`;
}

export const commissionLabels = {
  proyectada: "Proyectada",
  por_pagar: "Por pagar",
  pagada: "Pagada",
  anulada: "Anulada",
} as const;

/** Sugerencia de código a partir del nombre: "Juan Pérez Gómez" → "juan-perez". */
export function suggestCode(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join("-")
    .slice(0, 24)
    .replace(/-+$/, "");
}
