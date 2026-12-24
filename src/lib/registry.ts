/**
 * Datos del registro genealógico, con los mismos campos del certificado de Asocebú (A.C.C.G.C.).
 * El número de registro, nombre, color, nacimiento, padre y madre viven en columnas propias de `animals`.
 */
export type Ancestor = { name?: string; number?: string; registration?: string };
/** Ruta desde el animal: p = padre, m = madre. «pm» es la madre del padre. */
export type AncestorKey = "pp" | "ppp" | "ppm" | "pm" | "pmp" | "pmm" | "mp" | "mpp" | "mpm" | "mm" | "mmp" | "mmm";
export type EvalKey = "pta305" | "ptap" | "ptag" | "nacimiento" | "m4" | "m7" | "m12" | "m18";
export type EvalRow = "numero" | "haciendas" | "diferencia" | "exactitud";
export type Show = { date?: string; name?: string; city?: string; competition?: string; place?: string };

export type Registry = {
  code?: string;
  animalType?: string;
  number?: string;
  numberPlace?: string;
  registeredOn?: string;
  breeder?: string;
  owner?: string;
  brandImage?: string;
  brandPlace?: string;
  dairyControl?: boolean;
  genotyped?: boolean;
  filiated?: boolean;
  a2a2?: boolean;
  genomic?: boolean;
  offspring?: string;
  genotypeLab?: string;
  genotypedOn?: string;
  genomicLab?: string;
  genomicOn?: string;
  sireNumber?: string;
  damNumber?: string;
  ancestors?: Partial<Record<AncestorKey, Ancestor>>;
  evaluation?: Partial<Record<EvalKey, Partial<Record<EvalRow, string>>>>;
  igt?: string;
  shows?: Show[];
};

export const ancestorKeys: AncestorKey[] = ["pp", "ppp", "ppm", "pm", "pmp", "pmm", "mp", "mpp", "mpm", "mm", "mmp", "mmm"];

export const ancestorLabels: Record<AncestorKey, string> = {
  pp: "Abuelo paterno", pm: "Abuela paterna", mp: "Abuelo materno", mm: "Abuela materna",
  ppp: "Padre del abuelo paterno", ppm: "Madre del abuelo paterno", pmp: "Padre de la abuela paterna", pmm: "Madre de la abuela paterna",
  mpp: "Padre del abuelo materno", mpm: "Madre del abuelo materno", mmp: "Padre de la abuela materna", mmm: "Madre de la abuela materna",
};

export const evalTraits: Record<EvalKey, string> = {
  pta305: "PTA proy. 305", ptap: "PTAP", ptag: "PTAG", nacimiento: "Nacimiento", m4: "4 meses", m7: "7 meses", m12: "12 meses", m18: "18 meses",
};
export const evalRows: Record<EvalRow, string> = { numero: "Número", haciendas: "Haciendas", diferencia: "Diferencia", exactitud: "Exactitud" };

export const registryFlags = {
  dairyControl: "Control lechero",
  genotyped: "Genotipificación",
  filiated: "Filiado",
  a2a2: "A2A2",
  genomic: "Genómica",
} as const;

type Core = {
  name: string;
  registration: string | null;
  color: string | null;
  birthDate: string | null;
  sireName: string | null;
  sireRegistration: string | null;
  damName: string | null;
  damRegistration: string | null;
  asocebu: Registry;
};

/** Árbol de tres generaciones listo para pintar. */
export type PedigreeNode = Ancestor & { role: string; parents: PedigreeNode[] };
export function pedigreeOf(a: Core): PedigreeNode[] {
  const g = a.asocebu.ancestors ?? {};
  const node = (k: AncestorKey, parents: AncestorKey[] = []): PedigreeNode => ({ ...g[k], role: ancestorLabels[k], parents: parents.map((p) => node(p)) });
  return [
    { role: "Padre", name: a.sireName ?? undefined, number: a.asocebu.sireNumber, registration: a.sireRegistration ?? undefined, parents: [node("pp", ["ppp", "ppm"]), node("pm", ["pmp", "pmm"])] },
    { role: "Madre", name: a.damName ?? undefined, number: a.asocebu.damNumber, registration: a.damRegistration ?? undefined, parents: [node("mp", ["mpp", "mpm"]), node("mm", ["mmp", "mmm"])] },
  ];
}

export const hasEvaluation = (r: Registry) => Boolean(r.igt) || Object.values(r.evaluation ?? {}).some((t) => Object.values(t ?? {}).some(Boolean));

/** Datos del certificado que todavía faltan. */
export function missingRegistryData(a: Core): string[] {
  const r = a.asocebu;
  const checks: [unknown, string][] = [
    [a.registration, "número de registro"], [r.number, "número del animal"], [r.numberPlace, "lugar del número"], [a.color, "color"],
    [a.birthDate, "fecha de nacimiento"], [r.registeredOn, "fecha de registro"], [r.breeder, "criador"], [r.owner, "propietario"],
    [r.brandImage, "imagen de la marca"], [r.brandPlace, "lugar de la marca"], [r.animalType, "tipo de animal"],
    [a.sireName, "padre"], [a.sireRegistration, "registro del padre"], [a.damName, "madre"], [a.damRegistration, "registro de la madre"],
  ];
  const out = checks.filter(([v]) => !v).map(([, l]) => l);
  const without = ancestorKeys.filter((k) => !r.ancestors?.[k]?.name).length;
  if (without) out.push(without === 1 ? "1 abuelo o bisabuelo" : `${without} abuelos y bisabuelos`);
  return out;
}
