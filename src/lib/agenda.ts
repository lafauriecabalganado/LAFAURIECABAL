/** De dónde sale cada línea de la agenda. */
export const agendaKinds = {
  cliente: "Clientes",
  cotizacion: "Cotizaciones",
  cobro: "Cobros",
  entrega: "Entregas",
  sanidad: "Sanidad",
  laboratorio: "Laboratorio",
  termo: "Termos",
} as const;
export type AgendaKind = keyof typeof agendaKinds;
export const isAgendaKind = (v: unknown): v is AgendaKind => typeof v === "string" && Object.hasOwn(agendaKinds, v);
export type AgendaItem = { key: string; kind: AgendaKind; date: string; title: string; detail: string; href: string; /** Se puede dar por hecho desde la agenda. */ done?: { of: "cliente" | "sanidad"; id: string }; phone?: string | null };
