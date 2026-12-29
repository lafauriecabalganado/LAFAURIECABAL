"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveCostsAction, saveExpenseAction, type FormState } from "@/app/admin/actions";
import { expenseCategories } from "@/lib/expenses";
import { formatNumber, labels, todayBogota } from "@/lib/format";
import { Submit } from "./submit";
import { Badge, Field } from "./ui";

const thousands = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 13);
  return d ? formatNumber(Number(d)) : "";
};

export type ExpenseDraft = { id: string; date: string; category: string; description: string | null; amountCop: number };

export function ExpenseForm({ expense }: { expense?: ExpenseDraft }) {
  const [state, action] = useActionState<FormState, FormData>(saveExpenseAction, {});
  const [amount, setAmount] = useState(expense ? formatNumber(expense.amountCop) : "");
  const e = (k: string) => state.fields?.[k];
  const category = state.data?.category ?? expense?.category ?? "";
  return (
    <form action={action} className="card p-5 md:p-6">
      <h2 className="mb-5 text-sm font-semibold">{expense ? "Corregir gasto" : "Anotar un gasto"}</h2>
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="Fecha" name="date" error={e("date")}><input id="date" type="date" name="date" max={todayBogota()} defaultValue={state.data?.date ?? expense?.date ?? todayBogota()} className="field" required /></Field>
        <Field label="Categoría" name="category" error={e("category")}>
          <select key={category} id="category" name="category" defaultValue={category} className="field" required>
            <option value="" disabled>Seleccione…</option>
            {Object.entries(expenseCategories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Valor (COP)" name="amountCop" error={e("amountCop")}><input id="amountCop" name="amountCop" inputMode="numeric" value={amount} onChange={(ev) => setAmount(thousands(ev.target.value))} className="field" placeholder="1.500.000" required /></Field>
        <Field label="Detalle (opcional)" name="description" error={e("description")}><input id="description" name="description" maxLength={200} defaultValue={state.data?.description ?? expense?.description ?? ""} className="field" /></Field>
      </div>
      {state.error && <p className="mt-4 text-sm text-bad">{state.error}</p>}
      <div className="mt-5 flex justify-end gap-2">{expense && <Link href="/admin/gastos" className="btn btn-ghost">Cancelar</Link>}<Submit>{expense ? "Guardar cambios" : "Anotar gasto"}</Submit></div>
    </form>
  );
}

type Item = { id: string; name: string; breed: string; type: keyof typeof labels.productType; status: keyof typeof labels.status; cost: number | null };

export function CostsForm({ items }: { items: Item[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveCostsAction, {});
  const initial = (i: Item) => (i.cost == null ? "" : formatNumber(i.cost));
  const [values, setValues] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const changed = items.filter((i) => values[i.id] != null && values[i.id] !== initial(i));
  const shown = items.filter((i) => `${i.name} ${i.breed}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <form action={action}>
      <input type="hidden" name="costs" value={JSON.stringify(changed.map((i) => ({ animalId: i.id, costCop: values[i.id] })))} />
      {items.length > 8 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar bovino o raza" aria-label="Buscar bovino o raza" className="field mb-3" />}
      <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto">
        {shown.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-44"><p className="truncate text-sm font-medium">{i.name}</p><p className="truncate text-xs text-mist">{i.breed} · {labels.productType[i.type]}</p></div>
            <Badge value={i.status} label={labels.status[i.status]} />
            <input inputMode="numeric" value={values[i.id] ?? initial(i)} onChange={(e) => setValues((v) => ({ ...v, [i.id]: thousands(e.target.value) }))} aria-label={`Costo de ${i.name}${i.type === "pajilla" || i.type === "embrion" ? " por unidad" : ""}`} placeholder={i.type === "pajilla" || i.type === "embrion" ? "Costo por unidad" : "Costo"} className="field !w-44 text-right tabular-nums" />
          </li>
        ))}
        {!shown.length && <li className="py-6 text-sm text-mist">{items.length ? "Ningún bovino coincide con la búsqueda." : "Aún no hay bovinos registrados."}</li>}
      </ul>
      {state.error && <p className="mt-4 text-sm text-bad">{state.error}</p>}
      <div className="mt-5 flex items-center justify-end gap-4">
        <p role="status" className="text-xs text-mist">{changed.length ? `${changed.length} sin guardar` : state.ok ? "Costos guardados" : ""}</p>
        <Submit>Guardar costos</Submit>
      </div>
    </form>
  );
}
