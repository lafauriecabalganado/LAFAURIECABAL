"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Baby, Beef, Dna, Egg, FlaskRound, Megaphone, X, type LucideIcon } from "lucide-react";

type Role = "admin" | "vendedor" | "lector";
const rank = { lector: 1, vendedor: 2, admin: 3 };

const options: { href: string; title: string; text: string; icon: LucideIcon; min: Role; tint: string }[] = [
  { href: "/admin/bovinos/nuevo?tipo=ejemplar", title: "Ejemplar", text: "Toro, vaca, novilla o ternero", icon: Beef, min: "vendedor", tint: "from-[#f6e6bb] via-[#c8a15a] to-[#8d6b2f]" },
  { href: "/admin/bovinos/nuevo?tipo=embrion", title: "Embrión", text: "Fresco o congelado, sexado", icon: Egg, min: "vendedor", tint: "from-[#f3d9b0] via-[#c98d5a] to-[#7a4a26]" },
  { href: "/admin/bovinos/nuevo?tipo=pajilla", title: "Pajilla", text: "Semen de toro probado", icon: FlaskRound, min: "vendedor", tint: "from-[#e6ead7] via-[#a7b37a] to-[#56603a]" },
  { href: "/admin/bovinos/nuevo?tipo=prenez", title: "Preñez", text: "Receptora confirmada", icon: Baby, min: "vendedor", tint: "from-[#f0dccd] via-[#c79b84] to-[#7d5242]" },
  { href: "/admin/razas/nueva", title: "Raza", text: "Nueva raza con foto", icon: Dna, min: "admin", tint: "from-[#ece4d4] via-[#b9a98a] to-[#6b5d45]" },
  { href: "/admin/configuracion?ver=sitio", title: "Aviso y portada", text: "Textos, cifras, contacto", icon: Megaphone, min: "admin", tint: "from-[#f6e6bb] via-[#d8b06a] to-[#a07228]" },
];

export const canPublish = (role: Role) => rank[role] >= rank.vendedor;

/** Hoja "Publicar": accesos directos a todo lo que se muestra en la web. */
export function PublishSheet({ role, onClose }: { role: Role; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const visible = options.filter((o) => rank[role] >= rank[o.min]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center lg:items-center" role="dialog" aria-modal="true" aria-label="Publicar" onClick={onClose}>
      <div className="absolute inset-0 bg-black/65 backdrop-blur-md animate-[fade-up_.3s_both]" />
      <div
        className="glass relative w-full max-w-lg rounded-t-[32px] border border-white/10 p-5 pb-[calc(var(--safe-bottom)+1.25rem)] shadow-[0_-30px_80px_-20px_rgba(200,161,90,0.25)] rise lg:rounded-[32px] lg:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 lg:hidden" />
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="eyebrow">Publicar</p>
            <h2 className="font-display mt-1 text-3xl">¿Qué desea publicar?</h2>
            <p className="mt-1 text-sm text-mist">Aparece en la web y en la app apenas lo guarde.</p>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-mist hover:text-ivory" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {visible.map((o, i) => (
            <Link
              key={o.href}
              href={o.href}
              onClick={onClose}
              style={{ animationDelay: `${60 + i * 45}ms` }}
              className="rise group flex flex-col items-start gap-3 rounded-3xl border border-white/[0.07] bg-white/[0.03] p-4 transition-all duration-500 ease-[var(--ease-apple)] hover:-translate-y-0.5 hover:border-gold/30 hover:bg-white/[0.06] active:scale-95"
            >
              <span className={`shine grid h-12 w-12 place-items-center rounded-[15px] bg-gradient-to-br ${o.tint} text-ink shadow-[0_10px_24px_-10px_rgba(200,161,90,0.8),inset_0_1px_0_rgba(255,255,255,0.6)]`}>
                <o.icon className="h-6 w-6" strokeWidth={1.9} />
              </span>
              <span>
                <span className="block text-sm font-semibold">{o.title}</span>
                <span className="block text-[0.72rem] leading-snug text-mist">{o.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
