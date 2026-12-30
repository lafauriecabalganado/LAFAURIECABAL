"use client";
import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import clsx from "clsx";
import { ArrowRightLeft, CalendarClock, MessageCircle } from "lucide-react";
import {
  closestCorners, DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent,
} from "@dnd-kit/core";
import { deleteClientAction, moveClientAction } from "@/app/admin/actions";
import { clientStageKeys, clientStages, type Board, type BoardCard, type ClientStage } from "@/lib/client-stages";
import { formatDate, shortCop } from "@/lib/format";
import { intlPhone } from "@/lib/ranchers";
import { RowActions } from "./crud";

const dot: Record<ClientStage, string> = { prospecto: "bg-gold", contactado: "bg-sky-300", negociacion: "bg-warn", activo: "bg-ok", inactivo: "bg-dim" };
const empty: Record<ClientStage, string> = {
  prospecto: "Gente nueva por contactar", contactado: "Ya habló con ellos", negociacion: "Cotizando o por decidir", activo: "Ya le compraron", inactivo: "Dejaron de comprar o no les interesa",
};
/** La columna bajo el dedo o el cursor; si está entre dos, la más cercana. */
const collision: CollisionDetection = (args) => { const hit = pointerWithin(args); return hit.length ? hit : closestCorners(args); };

type Props = { board: Board; canMove: boolean; canDelete: boolean; today: string; q?: string };

export function ClientBoard({ board, canMove, canDelete, today, q }: Props) {
  const [cards, applyMove] = useOptimistic(board.cards, (list: BoardCard[], m: { id: string; stage: ClientStage }) => {
    const card = list.find((c) => c.id === m.id);
    return card ? [{ ...card, stage: m.stage }, ...list.filter((c) => c !== card)] : list;
  });
  const [dragging, setDragging] = useState<BoardCard | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // En celular se mantiene presionada la tarjeta; así deslizar la pantalla no la mueve.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  const move = (id: string, stage: ClientStage) => {
    const card = cards.find((c) => c.id === id);
    if (!card || card.stage === stage) return;
    setMessage({ text: `${card.name} pasó a ${clientStages[stage]}.` });
    startTransition(async () => {
      applyMove({ id, stage });
      const r = await moveClientAction(id, stage).catch(() => ({ error: "Sin conexión." }));
      if (r.error) startTransition(() => setMessage({ text: `No se pudo mover a ${card.name}: ${r.error}`, bad: true }));
    });
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    if (over) move(String(active.id), over.id as ClientStage);
  };

  return (
    <>
      <p role="status" className={clsx("mb-3 min-h-5 text-xs", message?.bad ? "text-bad" : "text-mist")}>
        {message?.text ?? (canMove && board.cards.length > 0 && <><span className="md:hidden">Mantenga presionada una tarjeta para moverla de columna.</span><span className="hidden md:inline">Arrastre las tarjetas para cambiarlas de columna.</span></>)}
      </p>
      <DndContext
        id="clientes"
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={({ active }) => { setMessage(null); setDragging(cards.find((c) => c.id === active.id) ?? null); }}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div className={clsx("no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8 xl:mx-0 xl:px-0", !dragging && "snap-x snap-mandatory scroll-px-4 md:snap-none")}>
          {clientStageKeys.map((stage) => {
            const list = cards.filter((c) => c.stage === stage);
            const total = board.totals[stage] - board.cards.filter((c) => c.stage === stage).length + list.length;
            return (
              <Column key={stage} stage={stage} total={total} active={Boolean(dragging)}>
                {list.map((c) => <Card key={c.id} card={c} canMove={canMove} canDelete={canDelete} today={today} onMove={move} />)}
                {!list.length && <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-xs text-dim">{q ? "Sin resultados aquí" : empty[stage]}</p>}
                {total > list.length && (
                  <Link href={`/admin/clientes?${new URLSearchParams({ vista: "lista", estado: stage, ...(q && { q }) })}`} className="block rounded-xl py-3 text-center text-xs text-gold hover:underline">Ver los {total.toLocaleString("es-CO")}</Link>
                )}
              </Column>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && <article className="card rotate-2 cursor-grabbing !border-gold/60 !bg-coal p-3.5 shadow-2xl"><Summary card={dragging} today={today} /></article>}
        </DragOverlay>
      </DndContext>
    </>
  );
}

function Column({ stage, total, active, children }: { stage: ClientStage; total: number; active: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <section
      ref={setNodeRef}
      data-stage={stage}
      aria-label={`${clientStages[stage]}: ${total}`}
      className={clsx(
        "flex min-h-72 w-[78vw] max-w-72 shrink-0 snap-start flex-col rounded-3xl border p-2.5 transition-colors md:w-60 xl:w-auto xl:min-w-0 xl:max-w-none xl:flex-1",
        isOver ? "border-gold/60 bg-gold/[0.07]" : active ? "border-line bg-white/[0.035]" : "border-transparent bg-white/[0.02]",
      )}
    >
      <h2 className="flex items-center gap-2 px-2 pt-1.5 pb-3 text-sm font-medium">
        <span className={clsx("h-2 w-2 rounded-full", dot[stage])} /> {clientStages[stage]}
        <span className="ml-auto text-xs text-mist tabular-nums">{total.toLocaleString("es-CO")}</span>
      </h2>
      <div className="flex-1 space-y-2">{children}</div>
    </section>
  );
}

function Summary({ card: c, today }: { card: BoardCard; today: string }) {
  const late = c.followUp && c.followUp <= today;
  return (
    <>
      <span className="line-clamp-2 text-sm leading-snug font-medium">{c.name}</span>
      <span className="mt-1 block truncate text-xs text-mist">{[c.farm, c.place].filter(Boolean).join(" · ") || c.phone || "Sin datos de finca"}</span>
      {c.purchases > 0 && <span className="mt-2 block text-xs font-semibold text-gold tabular-nums">{shortCop(c.spent)} en {c.purchases} {c.purchases === 1 ? "compra" : "compras"}</span>}
      {c.followUp && <span className={clsx("mt-2 flex items-center gap-1.5 text-xs", late ? "text-warn" : "text-mist")}><CalendarClock className="h-3.5 w-3.5 shrink-0" /> {late ? "Llamar: " : "Seguimiento: "}{formatDate(c.followUp)}</span>}
    </>
  );
}

const icon = "relative grid h-11 w-11 place-items-center rounded-xl text-mist transition-colors hover:bg-white/[0.07] hover:text-gold md:h-9 md:w-9";

function Card({ card: c, canMove, canDelete, today, onMove }: { card: BoardCard; canMove: boolean; canDelete: boolean; today: string; onMove: (id: string, stage: ClientStage) => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: c.id, disabled: !canMove });
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <article ref={setNodeRef} {...listeners} data-card={c.id} className={clsx("card p-3.5 select-none [-webkit-touch-callout:none] hover:border-gold/25", canMove && "cursor-grab", isDragging && "opacity-30")}>
      <Link href={`/admin/clientes/${c.id}`} draggable={false} className="block"><Summary card={c} today={today} /></Link>
      {/* Los botones y sus ventanas no deben iniciar un arrastre. */}
      <div onMouseDown={stop} onTouchStart={stop} className="mt-2 -mb-1.5 -ml-2 flex cursor-auto items-center">
        {canMove && (
          <label className={icon} title="Mover a otra columna">
            <ArrowRightLeft className="h-4 w-4" strokeWidth={1.7} />
            <select aria-label={`Mover a ${c.name}`} value={c.stage} onChange={(e) => onMove(c.id, e.target.value as ClientStage)} className="absolute inset-0 cursor-pointer opacity-0">
              {clientStageKeys.map((k) => <option key={k} value={k}>{clientStages[k]}</option>)}
            </select>
          </label>
        )}
        {c.phone && <a href={`https://wa.me/${intlPhone(c.phone)}`} target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label={`WhatsApp a ${c.name}`} className={icon}><MessageCircle className="h-4 w-4" strokeWidth={1.7} /></a>}
        <RowActions
          compact
          className="ml-auto"
          name={c.name}
          edit={canMove ? `/admin/clientes/${c.id}/editar` : undefined}
          remove={canDelete ? { action: deleteClientAction, id: c.id, detail: "Se borran sus datos de Clientes y todo su seguimiento. Si vino del Directorio, allí se conserva. Si tiene ventas no se puede borrar: páselo a Inactivo." } : undefined}
        />
      </div>
    </article>
  );
}
