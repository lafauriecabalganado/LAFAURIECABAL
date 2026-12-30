import { clientStages } from "./client-stages";
const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("es-CO");
const dateFmt = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });
const dateTimeFmt = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

export const formatCop = (v?: number | null) => (v == null ? "Consultar" : cop.format(v));
/** Pesos resumidos para tarjetas y gráficos: $ 850 mil, $ 12,5 M, $ 1.250 M. */
export function shortCop(v: number) {
  const n = Math.abs(v);
  const [div, unit] = n >= 999_500 ? [1e6, "\u00a0M"] : n >= 1000 ? [1000, "\u00a0mil"] : [1, ""];
  const x = v / div;
  return `${v < 0 ? "−" : ""}$\u00a0${new Intl.NumberFormat("es-CO", { maximumFractionDigits: div === 1e6 && Math.abs(x) < 100 ? 1 : 0 }).format(Math.abs(x))}${unit}`;
}
export const formatPct = (v: number, digits = 0) => `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: digits }).format(v * 100)}\u00a0%`;
export const formatNumber = (v?: number | null) => (v == null ? "—" : num.format(v));
/** Fecha "AAAA-MM-DD" (sin hora) se interpreta como día calendario, sin corrimiento de zona horaria. */
const toDate = (v: string | Date) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00-05:00`) : new Date(v));
export const formatDate = (v?: string | Date | null) => (v ? dateFmt.format(toDate(v)) : "—");
/** Hoy en Colombia, formato AAAA-MM-DD. */
export const todayBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
export const formatDateTime = (v?: string | Date | null) => (v ? dateTimeFmt.format(new Date(v)) : "—");

export function ageFrom(birth?: string | null) {
  if (!birth) return null;
  const b = new Date(birth);
  const now = new Date();
  const months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (months < 1) return "Recién nacido";
  if (months < 24) return `${months} meses`;
  return `${Math.floor(months / 12)} años`;
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

export const labels = {
  sex: { macho: "Macho", hembra: "Hembra" },
  productType: { ejemplar: "Ejemplar", embrion: "Embrión", pajilla: "Pajilla (semen)", prenez: "Preñez" },
  category: {
    toro: "Toro", vaca: "Vaca", novilla: "Novilla", novillo: "Novillo",
    ternero: "Ternero", ternera: "Ternera", donadora: "Donadora",
  },
  status: { disponible: "Disponible", reservado: "Reservado", vendido: "Vendido", no_disponible: "No disponible" },
  aptitude: { carne: "Carne", leche: "Leche", doble_proposito: "Doble propósito" },
  clientStatus: clientStages,
  clientSource: { web: "Sitio web", feria: "Feria", subasta: "Subasta", referido: "Referido", redes: "Redes sociales", otro: "Otro" },
  saleStatus: { cotizada: "Cotizada", reservada: "Reservada", pagada: "Pagada", entregada: "Entregada", cancelada: "Cancelada" },
  inquiryStatus: { nueva: "Nueva", en_gestion: "En gestión", convertida: "Convertida", descartada: "Descartada" },
  interaction: { llamada: "Llamada", whatsapp: "WhatsApp", email: "Correo", visita: "Visita", reunion: "Reunión", nota: "Nota", tarea: "Tarea" },
  role: { admin: "Administrador", vendedor: "Vendedor", lector: "Lector" },
} as const;

export const depLabels: Record<string, { label: string; unit: string }> = {
  pesoNacer: { label: "Peso al nacer", unit: "kg" },
  pesoDestete: { label: "Peso al destete", unit: "kg" },
  peso18m: { label: "Peso 18 meses", unit: "kg" },
  circunferenciaEscrotal: { label: "Circ. escrotal", unit: "cm" },
  leche: { label: "Habilidad lechera", unit: "kg" },
  areaOjoLomo: { label: "Área ojo de lomo", unit: "cm²" },
};
