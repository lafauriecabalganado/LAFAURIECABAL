"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Baby, Beef, Dna, Egg, FlaskConical, FlaskRound, Inbox, Megaphone, Receipt, Snowflake, Stethoscope, UserPlus, Wallet, X, type LucideIcon } from "lucide-react";
import { rank, type Role } from "./nav-items";

type Option = { href: string; title: string; text: string; icon: LucideIcon; min: Role; tint?: string };

export const recordOptions: Option[] = [
  { href: "/admin/clientes/nuevo", title: "Cliente", text: "Persona o empresa", icon: UserPlus, min: "vendedor" },
  { href: "/admin/ventas/nueva", title: "Venta o cotización", text: "Con IVA y retenciones", icon: Receipt, min: "vendedor" },
  { href: "/admin/sanidad/nuevo", title: "Vacuna o pesaje", text: "A uno o a varios", icon: Stethoscope, min: "vendedor" },
  { href: "/admin/laboratorio/nuevo", title: "Trabajo de laboratorio", text: "OPU, PIVE, transferencia", icon: FlaskConical, min: "vendedor" },
  { href: "/admin/banco", title: "Pajillas o embriones", text: "Guardar en un termo", icon: Snowflake, min: "vendedor" },
  { href: "/admin/consultas/nueva", title: "Consulta", text: "Alguien llamó o escribió", icon: Inbox, min: "vendedor" },
  { href: "/admin/gastos", title: "Gasto", text: "Para la contabilidad", icon: Wallet, min: "admin" },
];
export const publishOptions: Option[] = [
  { href: "/admin/bovinos/nuevo?tipo=ejemplar", title: "Ejemplar", text: "Toro, vaca, novilla o ternero", icon: Beef, min: "vendedor", tint: "from-[#f6e6bb] via-[#c8a15a] to-[#8d6b2f]" },
  { href: "/admin/bovinos/nuevo?tipo=embrion", title: "Embrión", text: "Fresco o congelado, sexado", icon: Egg, min: "vendedor", tint: "from-[#f3d9b0] via-[#c98d5a] to-[#7a4a26]" },
  { href: "/admin/bovinos/nuevo?tipo=pajilla", title: "Pajilla", text: "Semen de toro probado", icon: FlaskRound, min: "vendedor", tint: "from-[#e6ead7] via-[#a7b37a] to-[#56603a]" },
  { href: "/admin/bovinos/nuevo?tipo=prenez", title: "Preñez", text: "Receptora confirmada", icon: Baby, min: "vendedor", tint: "from-[#f0dccd] via-[#c79b84] to-[#7d5242]" },
  { href: "/admin/razas/nueva", title: "Raza", text: "Nueva raza con foto", icon: Dna, min: "admin", tint: "from-[#ece4d4] via-[#b9a98a] to-[#6b5d45]" },
  { href: "/admin/configuracion?ver=sitio", title: "Aviso y portada", text: "Textos, cifras, contacto", icon: Megaphone, min: "admin", tint: "from-[#f6e6bb] via-[#d8b06a] to-[#a07228]" },
];
export const canCreate = (role: Role) => rank[role] >= rank.vendedor;

/** Hoja «Crear»: lo que se anota en el CRM y lo que sale en la página, separados. */
export function CreateSheet({ role, onClose }: { role: Role; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  const allowed = (o: Option) => rank[role] >= rank[o.min];
  return (
    <dialog
      ref={ref}
      aria-label="Crear"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-0 mx-auto mt-auto max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] border border-white/10 bg-coal text-ivory rise backdrop:bg-black/70 backdrop:backdrop-blur-md lg:my-auto lg:rounded-[32px]"
    >
      <div className="p-5 pb-[calc(var(--safe-bottom)+1.25rem)] lg:p-7">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 lg:hidden" />
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-3xl">Crear</h2>
          <button onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-white/5 text-mist hover:text-ivory" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <h3 className="mb-2 text-sm font-semibold">Anotar en el CRM</h3>
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          {recordOptions.filter(allowed).map((o) => (
            <Link key={o.href} href={o.href} onClick={onClose} className="group flex min-h-14 items-center gap-3 rounded-2xl px-2 py-1.5 transition-colors hover:bg-white/[0.05]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-gold transition-colors group-hover:bg-gold/15"><o.icon className="h-5 w-5" strokeWidth={1.7} /></span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{o.title}</span><span className="block truncate text-xs text-mist">{o.text}</span></span>
            </Link>
          ))}
        </div>
        <h3 className="mt-6 mb-3 text-sm font-semibold">Publicar en la página</h3>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {publishOptions.filter(allowed).map((o) => (
            <Link key={o.href} href={o.href} onClick={onClose} className="group flex flex-col items-start gap-2.5 rounded-3xl border border-white/[0.07] bg-white/[0.03] p-3 transition-colors hover:border-gold/30 hover:bg-white/[0.06] active:scale-[0.97] sm:p-4">
              <span className={`shine grid h-11 w-11 place-items-center rounded-[14px] bg-gradient-to-br ${o.tint} text-ink`}><o.icon className="h-5 w-5" strokeWidth={1.9} /></span>
              <span><span className="block text-sm font-semibold">{o.title}</span><span className="hidden text-xs leading-snug text-mist sm:block">{o.text}</span></span>
            </Link>
          ))}
        </div>
      </div>
    </dialog>
  );
}
