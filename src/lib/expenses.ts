/** Categorías de gastos de operación. */
export const expenseCategories = {
  alimentacion: "Alimentación y suplementos",
  sanidad: "Veterinario y sanidad",
  reproduccion: "Laboratorio y reproducción",
  nomina: "Nómina y jornales",
  finca: "Finca, arriendo y servicios",
  transporte: "Transporte",
  mercadeo: "Ferias y mercadeo",
  impuestos: "Impuestos y trámites",
  otros: "Otros",
} as const;
export type ExpenseCategory = keyof typeof expenseCategories;
export const expenseKeys = Object.keys(expenseCategories) as [ExpenseCategory, ...ExpenseCategory[]];
