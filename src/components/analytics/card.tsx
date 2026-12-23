"use client";
import clsx from "clsx";
import { ChartNoAxesColumn, Table2 } from "lucide-react";
import { useState } from "react";

/** Tarjeta de gráfico con su equivalente en tabla. */
export function ChartCard({ title, hint, table, className, children }: { title: string; hint?: string; table?: React.ReactNode; className?: string; children: React.ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={clsx("card min-w-0 p-5 md:p-6", className)}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {hint && <p className="mt-1 text-xs text-mist">{hint}</p>}
        </div>
        {table && <TableToggle on={asTable} onChange={setAsTable} />}
      </div>
      {asTable ? table : children}
    </section>
  );
}

export function TableToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const Icon = on ? ChartNoAxesColumn : Table2;
  const label = on ? "Ver gráfico" : "Ver tabla";
  return (
    <button type="button" onClick={() => onChange(!on)} aria-label={label} title={label} className="-m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-mist transition-colors hover:bg-white/5 hover:text-ivory">
      <Icon className="h-4 w-4" strokeWidth={1.7} />
    </button>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-coal text-left text-xs text-mist">
          <tr>{head.map((h, i) => <th key={h} scope="col" className={clsx("py-2 pr-3 font-medium whitespace-nowrap", i && "text-right")}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, j) => (
            <tr key={j}>{r.map((c, i) => <td key={i} className={clsx("py-2 pr-3 whitespace-nowrap", i ? "text-right tabular-nums" : "text-mist")}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const NoData = ({ children = "Sin datos en este período." }: { children?: React.ReactNode }) => <p className="py-6 text-sm text-mist">{children}</p>;
