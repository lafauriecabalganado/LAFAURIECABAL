/** Laboratorio y banco genético: textos y listas que comparten formularios, validación y pantallas. */
export const jobKinds = {
  pive: "Aspiración y embriones (OPU + PIVE)",
  transferencia: "Transferencia de embriones",
  congelacion: "Congelación",
} as const;
export type JobKind = keyof typeof jobKinds;
export const jobKindKeys = Object.keys(jobKinds) as [JobKind, ...JobKind[]];
export const jobShort: Record<JobKind, string> = { pive: "OPU + PIVE", transferencia: "Transferencia", congelacion: "Congelación" };

export const jobStatuses = { programado: "Programado", en_proceso: "En proceso", terminado: "Terminado", cancelado: "Cancelado" } as const;
export type JobStatus = keyof typeof jobStatuses;
export const jobStatusKeys = Object.keys(jobStatuses) as [JobStatus, ...JobStatus[]];

export const transferResults = { por_confirmar: "Por confirmar", prenada: "Preñada", vacia: "Vacía" } as const;
export type TransferResult = keyof typeof transferResults;
export const transferResultKeys = Object.keys(transferResults) as [TransferResult, ...TransferResult[]];

export const lotKinds = { pajilla: "Pajillas", embrion: "Embriones" } as const;
export type LotKind = keyof typeof lotKinds;
export const lotKindKeys = Object.keys(lotKinds) as [LotKind, ...LotKind[]];

/** Motivos de un movimiento. «sign» dice si suma o resta; en un ajuste se escribe cuántas quedaron. */
export const moveReasons = {
  entrada: { label: "Entraron", sign: 1 },
  uso: { label: "Se usaron", sign: -1 },
  venta: { label: "Se vendieron o entregaron", sign: -1 },
  descarte: { label: "Se dañaron o descartaron", sign: -1 },
  ajuste: { label: "Conteo: corregir la cantidad", sign: 0 },
} as const;
export type MoveReason = keyof typeof moveReasons;
export const moveReasonKeys = Object.keys(moveReasons) as [MoveReason, ...MoveReason[]];

export const jobNumber = (n: number) => `L-${String(n).padStart(4, "0")}`;
/** Porcentaje entero, o nada si falta un dato o no hay de qué sacarlo. */
export const rate = (part?: number | null, whole?: number | null) => (part == null || !whole ? null : Math.round((part / whole) * 100));
export const place = (l: { canister?: string | null; cane?: string | null }) => [l.canister && `Canastilla ${l.canister}`, l.cane && `Bastón ${l.cane}`].filter(Boolean).join(" · ");
