/** Etapas del cliente, en el orden de las columnas del tablero. */
export const clientStages = { prospecto: "Prospecto", contactado: "Contactado", negociacion: "En negociación", activo: "Cliente", inactivo: "Inactivo" } as const;
export type ClientStage = keyof typeof clientStages;
export const clientStageKeys = Object.keys(clientStages) as [ClientStage, ...ClientStage[]];

export type BoardCard = { id: string; name: string; stage: ClientStage; farm: string | null; place: string | null; phone: string | null; purchases: number; spent: number; followUp: string | null; /** Cotizaciones vigentes. */ quotes: number };
export type Board = { cards: BoardCard[]; totals: Record<ClientStage, number> };
