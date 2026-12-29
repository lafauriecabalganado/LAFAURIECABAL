import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { deleteExpenseAction } from "@/app/admin/actions";
import { CostsForm, ExpenseForm } from "@/components/admin/expense-forms";
import { Submit } from "@/components/admin/submit";
import { PageHeader } from "@/components/admin/ui";
import { monthLabel, monthOf } from "@/lib/bi/dates";
import { expenseCategories } from "@/lib/expenses";
import { formatCop, formatDate } from "@/lib/format";
import { listCosts, listExpenses } from "@/server/expenses";
import { requireUser } from "@/server/session";

export const metadata = { title: "Gastos y costos" };

export default async function Gastos({ searchParams }: PageProps<"/admin/gastos">) {
  await requireUser("admin");
  const { editar, guardado } = await searchParams;
  const [expenses, animals] = await Promise.all([listExpenses(), listCosts()]);
  const editing = expenses.find((e) => e.id === editar);
  const months = [...new Set(expenses.map((e) => monthOf(e.date)))];
  return (
    <>
      <PageHeader title="Gastos y costos" subtitle="Con estos datos el tablero calcula su utilidad real." action={<Link href="/admin?ver=contabilidad" className="btn btn-ghost btn-sm">Ver contabilidad</Link>} />
      <div className="grid grid-cols-1 gap-4">
        {guardado && !editing && <p role="status" className="rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">Gasto guardado.</p>}
        <ExpenseForm key={editing?.id ?? `nuevo-${expenses[0]?.id}-${expenses.length}`} expense={editing} />

        <section className="card p-5 md:p-6">
          <h2 className="text-sm font-semibold">Gastos anotados</h2>
          <p className="mt-1 text-xs leading-relaxed text-mist">La compra de un animal no va aquí: anótela abajo como su costo, para no contarla dos veces.</p>
          {!expenses.length && <p className="pt-5 text-sm text-mist">Aún no hay gastos. Empiece por los de este mes: alimentación, nómina y veterinario.</p>}
          {months.map((mo) => {
            const list = expenses.filter((e) => monthOf(e.date) === mo);
            return (
              <div key={mo} className="mt-6">
                <div className="flex justify-between border-b border-white/20 pb-2 text-sm font-semibold"><h3 className="capitalize">{monthLabel(mo, true)}</h3><span className="tabular-nums">{formatCop(list.reduce((s, e) => s + e.amountCop, 0))}</span></div>
                <ul className="divide-y divide-line">
                  {list.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1"><p className="truncate text-sm">{expenseCategories[e.category]}</p><p className="truncate text-xs text-mist">{formatDate(e.date)}{e.description && ` · ${e.description}`}</p></div>
                      <span className="text-sm whitespace-nowrap tabular-nums">{formatCop(e.amountCop)}</span>
                      <Link href={`/admin/gastos?editar=${e.id}`} aria-label={`Corregir gasto de ${formatCop(e.amountCop)}`} className="grid h-9 w-9 place-items-center rounded-full text-mist hover:bg-white/5 hover:text-ivory"><Pencil className="h-4 w-4" strokeWidth={1.7} /></Link>
                      <form action={deleteExpenseAction}>
                        <input type="hidden" name="id" value={e.id} />
                        <Submit className="!min-h-9 !px-2.5 text-mist hover:text-bad" confirm={`¿Borrar este gasto de ${formatCop(e.amountCop)}?`}><Trash2 className="h-4 w-4" strokeWidth={1.7} /><span className="sr-only">Borrar</span></Submit>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>

        <section id="costos" className="card scroll-mt-24 p-5 md:p-6">
          <h2 className="text-sm font-semibold">Costo de cada bovino</h2>
          <p className="mt-1 mb-5 text-xs leading-relaxed text-mist">Lo que pagó por él o lo que le costó producirlo. En pajillas y embriones, el costo de una unidad. Solo lo ven los administradores: no sale en la página ni en la API.</p>
          <CostsForm items={animals} />
        </section>
      </div>
    </>
  );
}
