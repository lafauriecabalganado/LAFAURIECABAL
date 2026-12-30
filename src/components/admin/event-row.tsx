import { deleteEventAction, updateEventAction } from "@/app/admin/ranch-actions";
import type { AnimalEvent } from "@/db/schema";
import { formatDate, formatNumber } from "@/lib/format";
import { eventKinds, examResults } from "@/lib/herd";
import { DeleteButton, FormDialog } from "./crud";
import { EventEditFields } from "./ranch-forms";
import { Badge } from "./ui";

/** Una anotación de sanidad o pesaje. `title` va cuando la lista mezcla animales. */
export function EventRow({ event: e, title, extra, today, canEdit }: { event: AnimalEvent; title?: React.ReactNode; extra?: string; today: string; canEdit: boolean }) {
  const what = e.kind === "peso" ? `${formatNumber(Number(e.weightKg))} kg` : e.detail;
  const label = `${eventKinds[e.kind].toLowerCase()} del ${formatDate(e.date)}`;
  return (
    <li className="flex items-start gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">{title && <span className="font-medium">{title}</span>}<span className={title ? "text-mist" : "font-medium"}>{eventKinds[e.kind]}{what && `: ${what}`}</span>{e.result && <Badge value={e.result} label={examResults[e.result]} />}{e.withdrawalUntil && e.withdrawalUntil >= today && <Badge value="pendiente" label={`En retiro hasta ${formatDate(e.withdrawalUntil)}`} />}</p>
        <p className="mt-1 text-xs text-mist">{formatDate(e.date)}{extra && ` · ${extra}`}{e.nextDate && (e.nextDoneAt ? " · Repetición hecha" : ` · Repetir el ${formatDate(e.nextDate)}`)}</p>
        {e.notes && <p className="mt-1 text-xs leading-relaxed break-words whitespace-pre-line text-mist">{e.notes}</p>}
      </div>
      {canEdit && (
        <div className="flex shrink-0">
          <FormDialog compact action={updateEventAction} id={e.id} title="Editar anotación" name={label}><EventEditFields event={e} today={today} /></FormDialog>
          <DeleteButton compact action={deleteEventAction} id={e.id} name={label} />
        </div>
      )}
    </li>
  );
}
