import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, CalendarClock, MessageCircle, UserPlus } from "lucide-react";
import { deleteInteractionAction, updateInteractionAction } from "@/app/admin/actions";
import type { ClientStage } from "@/lib/client-stages";
import { formatDate, formatDateTime, labels } from "@/lib/format";
import { intlPhone } from "@/lib/ranchers";
import { DeleteButton, FormDialog } from "./crud";
import { activityIcon, type ActivityType } from "./activity-icon";
import { InteractionFields } from "./interaction-form";
import { TaskCheck } from "./task-check";
import { Badge } from "./ui";

type Task = { id: string; type: ActivityType; summary: string; nextStep: string | null; nextFollowUp: string | null; clientId?: string; client?: string; phone?: string | null };

export const taskTitle = (x: Pick<Task, "type" | "summary" | "nextStep">) => (x.type === "tarea" ? x.summary : (x.nextStep ?? "Hacer seguimiento"));

/** Tareas pendientes. Con `client`, cada una enlaza a su ficha. */
export function TaskList({ tasks, today, canEdit }: { tasks: Task[]; today: string; canEdit: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {tasks.map((x) => {
        const due = x.nextFollowUp!;
        const title = taskTitle(x);
        const phone = intlPhone(x.phone);
        return (
          <li key={x.id} className="flex items-start gap-2 py-2.5">
            {canEdit && <TaskCheck id={x.id} name={title} />}
            <div className="min-w-0 flex-1 py-1.5 md:py-1">
              <p className="text-sm leading-snug break-words">{title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mist">
                <span className={clsx("inline-flex items-center gap-1", due < today ? "text-bad" : due === today && "text-warn")}><CalendarClock className="h-3.5 w-3.5" /> {due < today ? `Atrasada · ${formatDate(due)}` : due === today ? "Hoy" : formatDate(due)}</span>
                {x.clientId && <Link href={`/admin/clientes/${x.clientId}`} className="text-gold hover:underline">{x.client}</Link>}
              </p>
            </div>
            {phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${x.client}`} title="WhatsApp" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-mist hover:bg-white/[0.07] hover:text-gold md:h-9 md:w-9"><MessageCircle className="h-4 w-4" strokeWidth={1.7} /></a>}
          </li>
        );
      })}
    </ul>
  );
}

type Activity = Task & { followUpDoneAt: Date | null; fromStage: ClientStage | null; toStage: ClientStage | null; createdAt: Date; user: { name: string } | null };

/** Historial del cliente, de lo más reciente a cuando se creó. */
export function Timeline({ items, canEdit, canDelete, created }: { items: Activity[]; canEdit: boolean; canDelete: boolean; created?: { at: Date; source: string } }) {
  const dot = "absolute top-0 left-0 grid h-9 w-9 place-items-center rounded-full border border-line bg-coal text-gold";
  return (
    <ol className="relative space-y-6 before:absolute before:top-2 before:bottom-2 before:left-[17px] before:w-px before:bg-line">
      {items.map((i) => {
        const Icon = activityIcon[i.type];
        return (
          <li key={i.id} className="relative pl-13">
            <span className={dot}><Icon className="h-4 w-4" strokeWidth={1.7} /></span>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{labels.interaction[i.type]}</p>
                <p className="text-xs text-mist">{formatDateTime(i.createdAt)} · {i.user?.name ?? "Sistema"}</p>
              </div>
              <div className="-mt-1 flex shrink-0">
                {canEdit && <FormDialog compact action={updateInteractionAction} id={i.id} title="Corregir actividad" name="actividad"><InteractionFields value={i} noTask={Boolean(i.toStage)} /></FormDialog>}
                {canDelete && <DeleteButton compact action={deleteInteractionAction} id={i.id} name="esta actividad" detail={i.toStage ? "Se borra del historial. El cliente sigue en la etapa en que está." : undefined} />}
              </div>
            </div>
            {i.fromStage && i.toStage && (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <Badge value={i.fromStage} label={labels.clientStatus[i.fromStage]} /> <ArrowRight className="h-3.5 w-3.5 text-dim" aria-label="pasó a" /> <Badge value={i.toStage} label={labels.clientStatus[i.toStage]} />
              </p>
            )}
            <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-line">{i.summary}</p>
            {i.nextFollowUp && (
              <div className="mt-1.5 flex items-center gap-1 text-xs text-mist">
                <span className={clsx("min-w-0", i.followUpDoneAt && "line-through decoration-dim")}>{i.type === "tarea" ? "Para el" : `${taskTitle(i)} ·`} {formatDate(i.nextFollowUp)}</span>
                {i.followUpDoneAt ? <><span className="ml-1 text-ok">Hecha</span>{canEdit && <TaskCheck done id={i.id} name={taskTitle(i)} />}</> : <span className="ml-1 text-warn">Pendiente</span>}
              </div>
            )}
            {!i.nextFollowUp && i.nextStep && <p className="mt-1.5 text-xs text-mist">Sigue: {i.nextStep}</p>}
          </li>
        );
      })}
      {created && (
        <li className="relative min-h-9 pl-13">
          <span className={dot}><UserPlus className="h-4 w-4" strokeWidth={1.7} /></span>
          <p className="text-sm font-medium">Llegó al CRM</p>
          <p className="text-xs text-mist">{formatDateTime(created.at)} · {created.source}</p>
        </li>
      )}
    </ol>
  );
}
