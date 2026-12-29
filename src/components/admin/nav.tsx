"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Beef, Dna, Inbox, LayoutDashboard, LogOut, Receipt, Settings, Users, MoreHorizontal, ExternalLink, Plus, ScanLine, Handshake, Wallet, BookUser,
} from "lucide-react";
import { PublishSheet, canPublish } from "./publish-sheet";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo, LogoMark } from "@/components/site/logo";
import { ScanButton } from "@/components/devices/scan-button";

const items = [
  { href: "/admin", label: "Tablero", icon: LayoutDashboard, min: "lector" },
  { href: "/admin/bovinos", label: "Bovinos", icon: Beef, min: "lector" },
  { href: "/admin/clientes", label: "Clientes", icon: Users, min: "lector" },
  { href: "/admin/directorio", label: "Directorio", icon: BookUser, min: "vendedor" },
  { href: "/admin/ventas", label: "Ventas", icon: Receipt, min: "lector" },
  { href: "/admin/gastos", label: "Gastos y costos", icon: Wallet, min: "admin" },
  { href: "/admin/comisionistas", label: "Comisionistas", icon: Handshake, min: "vendedor" },
  { href: "/admin/consultas", label: "Consultas web", icon: Inbox, min: "lector" },
  { href: "/admin/razas", label: "Razas", icon: Dna, min: "lector" },
  { href: "/admin/dispositivos", label: "Dispositivos", icon: ScanLine, min: "lector" },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings, min: "admin" },
] as const;

type U = { name: string; email: string; role: "admin" | "vendedor" | "lector" };
const rank = { lector: 1, vendedor: 2, admin: 3 };

export function AdminNav({ user, newInquiries, openAccess = false }: { user: U; newInquiries: number; openAccess?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [publish, setPublish] = useState(false);
  const publisher = canPublish(user.role);
  const visible = items.filter((i) => rank[user.role] >= rank[i.min]);
  // Con permiso de publicar: Tablero, Bovinos, [Publicar], Clientes, Más. Sin permiso: 4 pestañas + Más.
  const tabs = visible.slice(0, publisher ? 3 : 4);
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const signOut = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      {/* Escritorio */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-coal lg:flex">
        <div className="px-6 py-6"><Link href="/admin" aria-label="Tablero" className="inline-block"><LogoMark className="h-16 w-[73px]" /></Link></div>
        {publisher && (
          <div className="px-3 pb-4">
            <button onClick={() => setPublish(true)} className="gold-squircle shine flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-transform duration-300 active:scale-[0.97]">
              <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} /> Publicar
            </button>
          </div>
        )}
        <div className="px-3 pb-4"><ScanButton variant="wide" /></div>
        <nav className="flex-1 space-y-0.5 px-3">
          {visible.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active(i.href) ? "bg-white/[0.06] text-ivory" : "text-mist hover:bg-white/[0.03] hover:text-ivory",
              )}
            >
              <i.icon className={clsx("h-[18px] w-[18px]", active(i.href) && "text-gold")} strokeWidth={1.7} />
              {i.label}
              {i.href === "/admin/consultas" && newInquiries > 0 && (
                <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-[0.65rem] font-bold text-ink">{newInquiries}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line p-4">
          <Link href="/" target="_blank" className="mb-3 flex items-center gap-2 px-2 text-xs text-mist hover:text-ivory">
            <ExternalLink className="h-3.5 w-3.5" /> Ver sitio público
          </Link>
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gold/15 text-sm font-semibold text-gold">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{user.name}</span>
              <span className="block truncate text-xs text-dim capitalize">{user.role}</span>
            </span>
            {!openAccess && (
              <button onClick={signOut} className="rounded-lg p-2 text-mist hover:bg-white/5 hover:text-ivory" aria-label="Cerrar sesión">
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Móvil: barra superior + pestañas inferiores tipo iOS */}
      <header className="glass pt-safe fixed inset-x-0 top-0 z-40 border-b border-line lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/admin" aria-label="Tablero"><Logo compact /></Link>
          <div className="flex items-center gap-2">
            {newInquiries > 0 && (
              <Link href="/admin/consultas" className="chip !border-gold/40 !text-gold">{newInquiries} nuevas</Link>
            )}
            <ScanButton variant="icon" />
          </div>
        </div>
      </header>
      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line lg:hidden" style={{ paddingBottom: "var(--safe-bottom)" }}>
        <ul className="grid h-[var(--tabbar-h)] grid-cols-5">
          {tabs.slice(0, 2).map((i) => (
            <li key={i.href}>
              <Link href={i.href} className={clsx("flex h-full flex-col items-center justify-center gap-1 text-[0.66rem]", active(i.href) ? "text-gold" : "text-mist")}>
                <i.icon className="h-[22px] w-[22px]" strokeWidth={active(i.href) ? 2 : 1.6} /> {i.label}
              </Link>
            </li>
          ))}
          {publisher ? (
            <li className="relative flex justify-center">
              <button
                onClick={() => setPublish(true)}
                aria-label="Publicar"
                className="gold-squircle shine absolute -top-5 grid h-[58px] w-[58px] place-items-center rounded-[20px] ring-4 ring-ink transition-transform duration-300 active:scale-90"
              >
                <Plus className="h-7 w-7" strokeWidth={2.4} />
              </button>
              <span className="absolute bottom-2 text-[0.66rem] font-semibold text-gold-soft">Publicar</span>
            </li>
          ) : (
            tabs.slice(2, 3).map((i) => (
              <li key={i.href}>
                <Link href={i.href} className={clsx("flex h-full flex-col items-center justify-center gap-1 text-[0.66rem]", active(i.href) ? "text-gold" : "text-mist")}>
                  <i.icon className="h-[22px] w-[22px]" strokeWidth={active(i.href) ? 2 : 1.6} /> {i.label}
                </Link>
              </li>
            ))
          )}
          {(publisher ? tabs.slice(2, 3) : tabs.slice(3, 4)).map((i) => (
            <li key={i.href}>
              <Link href={i.href} className={clsx("flex h-full flex-col items-center justify-center gap-1 text-[0.66rem]", active(i.href) ? "text-gold" : "text-mist")}>
                <i.icon className="h-[22px] w-[22px]" strokeWidth={active(i.href) ? 2 : 1.6} /> {i.label}
              </Link>
            </li>
          ))}
          <li>
            <button onClick={() => setMore(true)} className="flex h-full w-full flex-col items-center justify-center gap-1 text-[0.66rem] text-mist">
              <MoreHorizontal className="h-[22px] w-[22px]" strokeWidth={1.6} /> Más
            </button>
          </li>
        </ul>
      </nav>

      {/* Hoja inferior "Más" */}
      {more && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-[fade-up_.3s_both]" />
          <div
            className="glass absolute inset-x-0 bottom-0 rounded-t-[28px] border-t border-line p-4 pb-[calc(var(--safe-bottom)+1rem)] animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20" />
            <div className="grid grid-cols-3 gap-3">
              {visible.filter((i) => !tabs.includes(i)).map((i) => (
                <Link key={i.href} href={i.href} onClick={() => setMore(false)} className="card flex flex-col items-center gap-2 p-4 text-center text-xs">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold/10 text-gold"><i.icon className="h-6 w-6" strokeWidth={1.5} /></span>
                  {i.label}
                </Link>
              ))}
              <Link href="/" className="card flex flex-col items-center gap-2 p-4 text-center text-xs">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-mist"><ExternalLink className="h-6 w-6" strokeWidth={1.5} /></span>
                Sitio público
              </Link>
              {!openAccess && (
                <button onClick={signOut} className="card flex flex-col items-center gap-2 p-4 text-center text-xs text-bad">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-bad/10"><LogOut className="h-6 w-6" strokeWidth={1.5} /></span>
                  Salir
                </button>
              )}
            </div>
            <p className="mt-4 text-center text-xs text-dim">{user.name} · {user.email}</p>
          </div>
        </div>
      )}
      {publish && <PublishSheet role={user.role} onClose={() => setPublish(false)} />}
    </>
  );
}
