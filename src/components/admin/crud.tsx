"use client";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { Eye, Pencil, Trash2, X, type LucideIcon } from "lucide-react";
import type { FormState } from "@/app/admin/actions";
import { keepValues, Submit } from "./submit";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

const base = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors md:min-h-9";
const look = (compact?: boolean) => clsx(base, compact ? "w-11 md:w-9" : "border border-line bg-white/[0.03] px-3.5");

/** Ventana emergente. Se monta al abrir, así cada apertura empieza limpia. */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-line bg-coal text-left text-ivory shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 md:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="font-display text-2xl leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="-mt-1 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-mist hover:bg-white/5 hover:text-ivory"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function useModal() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return { open, trigger, show: () => setOpen(true), close: () => { setOpen(false); trigger.current?.focus(); } };
}

export function ActionLink({ href, label, icon: Icon, compact, external, name }: { href: string; label: string; icon: LucideIcon; compact?: boolean; external?: boolean; name?: string }) {
  return (
    <Link href={href} target={external ? "_blank" : undefined} title={compact ? label : undefined} aria-label={name ? `${label} ${name}` : undefined} className={clsx(look(compact), "text-mist hover:bg-white/[0.07] hover:text-gold")}>
      <Icon className="h-4 w-4" strokeWidth={1.7} /> {!compact && label}
    </Link>
  );
}

type DeleteProps = {
  action: Action;
  id: string;
  /** Cómo se llama lo que se borra: aparece en la pregunta. */
  name: string;
  /** Qué pasa al borrarlo. */
  detail?: string;
  /** A dónde ir después (cuando se borra desde su propia ficha). */
  back?: string;
  compact?: boolean;
  label?: string;
  before?: () => Promise<void>;
  /** Preguntas adicionales dentro de la ventana. Con ellas, tras un error se puede corregir e intentar de nuevo. */
  children?: React.ReactNode;
};

export function DeleteButton(p: DeleteProps) {
  const { open, trigger, show, close } = useModal();
  return (
    <>
      <button ref={trigger} type="button" onClick={show} title={p.compact ? "Borrar" : undefined} aria-label={`Borrar ${p.name}`} className={clsx(look(p.compact), "text-mist hover:!border-bad/40 hover:bg-bad/10 hover:text-bad")}>
        <Trash2 className="h-4 w-4" strokeWidth={1.7} /> {!p.compact && (p.label ?? "Borrar")}
      </button>
      {open && <DeleteDialog {...p} onClose={close} />}
    </>
  );
}

function DeleteDialog({ action, id, name, detail, back, before, children, onClose }: DeleteProps & { onClose: () => void }) {
  const [state, run] = useActionState<FormState, FormData>(async (prev, fd) => {
    await before?.();
    const r = await action(prev, fd);
    if (r.ok && !r.data?.notice) onClose();
    return r;
  }, {});
  if (state.data?.notice) {
    return (
      <Modal title="Listo" onClose={onClose}>
        <p role="status" className="text-sm leading-relaxed text-mist">{state.data.notice}</p>
        <div className="mt-6 flex justify-end"><button type="button" onClick={onClose} className="btn btn-gold">Entendido</button></div>
      </Modal>
    );
  }
  return (
    <Modal title={`¿Borrar ${name}?`} onClose={onClose}>
      <p className="text-sm leading-relaxed text-mist">{detail ?? "Esta acción no se puede deshacer."}</p>
      <form action={run} onReset={keepValues}>
        <input type="hidden" name="id" value={id} />
        {back && <input type="hidden" name="volver" value={back} />}
        {children}
        {state.error && <p role="alert" className="mt-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">{state.error && !children ? "Cerrar" : "Cancelar"}</button>
          {(!state.error || children) && <Submit className="btn-danger"><Trash2 className="h-4 w-4" /> Borrar</Submit>}
        </div>
      </form>
    </Modal>
  );
}

type FormDialogProps = {
  action: Action;
  id?: string;
  title: string;
  label?: string;
  icon?: "editar";
  name?: string;
  compact?: boolean;
  submit?: string;
  /** Botón propio en vez del lápiz de editar. */
  trigger?: { className: string; content: React.ReactNode };
  children: React.ReactNode;
};

/** Botón que abre un formulario corto. Se cierra solo al guardar. */
export function FormDialog(p: FormDialogProps) {
  const { open, trigger, show, close } = useModal();
  return (
    <>
      {p.trigger ? <button ref={trigger} type="button" onClick={show} className={p.trigger.className}>{p.trigger.content}</button> : (
        <button ref={trigger} type="button" onClick={show} title={p.compact ? (p.label ?? "Editar") : undefined} aria-label={`${p.label ?? "Editar"}${p.name ? ` ${p.name}` : ""}`} className={clsx(look(p.compact), "text-mist hover:bg-white/[0.07] hover:text-gold")}>
          <Pencil className="h-4 w-4" strokeWidth={1.7} /> {!p.compact && (p.label ?? "Editar")}
        </button>
      )}
      {open && <FormDialogBody {...p} onClose={close} />}
    </>
  );
}

type BodyProps = FormDialogProps & {
  onClose: () => void;
  /** Qué mostrar después de guardar. Si no devuelve nada, la ventana se cierra. */
  done?: (r: FormState) => { title: string; body: React.ReactNode } | null;
};

export function FormDialogBody({ action, id, title, submit = "Guardar cambios", children, onClose, done }: BodyProps) {
  const [state, run] = useActionState<FormState, FormData>(async (prev, fd) => {
    const r = await action(prev, fd);
    if (r.ok && !done?.(r)) onClose();
    return r;
  }, {});
  const errors = Object.values(state.fields ?? {});
  const after = state.ok ? done?.(state) : null;
  if (after) return <Modal title={after.title} onClose={onClose}>{after.body}</Modal>;
  return (
    <Modal title={title} onClose={onClose}>
      <form action={run} onReset={keepValues}>
        {id && <input type="hidden" name="id" value={id} />}
        <div className="space-y-4">{children}</div>
        {state.error && <p role="alert" className="mt-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{errors.length ? errors.join(" · ") : state.error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancelar</button>
          <Submit>{submit}</Submit>
        </div>
      </form>
    </Modal>
  );
}

/** Ver · Editar · Borrar, siempre en el mismo orden. */
export function RowActions({ name, view, viewLabel = "Ver", external, edit, remove, compact, className }: {
  name: string;
  view?: string;
  viewLabel?: string;
  external?: boolean;
  edit?: string;
  remove?: Omit<DeleteProps, "name" | "compact">;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-wrap items-center", compact ? "gap-0.5" : "gap-2", className)}>
      {view && <ActionLink href={view} label={viewLabel} icon={Eye} external={external} compact={compact} name={name} />}
      {edit && <ActionLink href={edit} label="Editar" icon={Pencil} compact={compact} name={name} />}
      {remove && <DeleteButton {...remove} name={name} compact={compact} />}
    </div>
  );
}
