/** Directorio ganadero: posibles compradores que todavía no son clientes. */
export const rancherStatus = { sin_contactar: "Sin contactar", contactado: "Contactado", interesado: "Interesado", no_contactar: "No contactar" } as const;
export type RancherStatus = keyof typeof rancherStatus;
export const rancherStatusKeys = Object.keys(rancherStatus) as [RancherStatus, ...RancherStatus[]];

export const directoryDepartments = ["Atlántico", "Bolívar", "Cesar", "Córdoba", "La Guajira", "Magdalena", "Sucre", "Santander", "Norte de Santander"];

/** Tamaño del hato, según los animales vacunados que trae el reporte. */
export const herdSizes = { "50": "50 o más animales", "100": "100 o más", "250": "250 o más", "500": "500 o más", "1000": "1.000 o más" } as const;

export type Farm = { department: string; municipality: string; vereda: string | null; animals: number };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Texto por el que se busca: sin tildes ni mayúsculas. */
export const searchText = (r: { fullName: string; docNumber?: string | null; phone?: string | null }) =>
  [plain(r.fullName), r.docNumber, r.phone?.replace(/\D/g, "")].filter(Boolean).join(" ");
/** «Juan Pér» → «juan:* & per:*»: encuentra por el comienzo de cada palabra. */
export const searchQuery = (q: string) => plain(q).split(/[^a-z0-9]+/).filter(Boolean).slice(0, 8).map((w) => `${w}:*`).join(" & ");

/** Lugares por los que se filtra: el departamento y el municipio de cada finca. */
export const placesOf = (farms: Pick<Farm, "department" | "municipality">[]) => [...new Set(farms.flatMap((f) => [f.department, `${f.department}|${f.municipality}`]))];

/** Celular con indicativo de Colombia, para wa.me y tel:. */
export const intlPhone = (phone?: string | null) => { const d = phone?.replace(/\D/g, ""); return d ? (d.length === 10 ? `57${d}` : d) : null; };
