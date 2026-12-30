"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChevronDown, ExternalLink, LogOut, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Search, X } from "lucide-react";
import { Logo, LogoMark } from "@/components/site/logo";
import { ScanButton } from "@/components/devices/scan-button";
import { authClient } from "@/lib/auth-client";
import { Command } from "./command";
import { canCreate, CreateSheet } from "./create-sheet";
import { activeHref, NAV_COOKIE, visibleGroups, type Badges, type NavItem, type Role } from "./nav-items";

type U = { name: string; email: string; role: Role };
type Prefs = { mini: boolean; closed: string[] };
const roleNames: Record<Role, string> = { admin: "Administrador", vendedor: "Vendedor", lector: "Solo consulta" };
const badgeHints: Record<keyof Badges, string> = { agenda: "para hoy o atrasados", consultas: "sin responder" };

const remember = (p: Prefs) => { document.cookie = `${NAV_COOKIE}=${p.mini ? 1 : 0}|${p.closed.join(".")}; path=/admin; max-age=31536000; samesite=lax`; };

/** Armazón del CRM: menú lateral en computador, barra y hoja en celular, y el contenido corrido según el ancho del menú. */
export function AdminShell({ user, badges, openAccess = false, prefs, children }: { user: U; badges: Badges; openAccess?: boolean; prefs: Prefs; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = activeHref(pathname, useSearchParams());
  const router = useRouter();
  const [{ mini, closed }, setPrefs] = useState(prefs);
  const [open, setOpen] = useState<"buscar" | "crear" | "mas" | null>(null);
  const [tip, setTip] = useState<{ label: string; y: number } | null>(null);
  const menu = useRef<HTMLElement>(null);
  const groups = visibleGroups(user.role);
  const creator = canCreate(user.role);
  const close = () => setOpen(null);

  const save = (p: Prefs) => {
    setPrefs(p);
    remember(p);
  };
  const toggleGroup = (id: string) => save({ mini, closed: closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id] });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => (o === "buscar" ? null : "buscar"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // La opción abierta siempre queda a la vista, aunque el menú sea más alto que la pantalla.
  useEffect(() => { menu.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest" }); }, [active]);

  const signOut = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };
  const hint = (label: string) => (mini ? { onMouseEnter: (e: React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ label, y: r.top + r.height / 2 }); }, onMouseLeave: () => setTip(null) } : {});
  const count = (i: NavItem) => (i.badge ? badges[i.badge] : 0);
  const all = groups.flatMap((g) => g.items);
  const tabs = ["/admin", "/admin/bovinos", "/admin/clientes"].map((h) => all.find((i) => i.href === h)!);
  const elsewhere = !!active && !tabs.some((x) => x.href === active);

  return (
    <div className="min-h-dvh bg-ink">
      {/* Computador */}
      <aside className={clsx("fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-coal transition-[width] duration-300 ease-[var(--ease-apple)] lg:flex", mini ? "w-[76px]" : "w-64")}>
        <div className={clsx("flex items-center pt-4 pb-3", mini ? "flex-col gap-3" : "justify-between pr-3 pl-5")}>
          <Link href="/admin" aria-label="Tablero"><LogoMark className={mini ? "h-10 w-[46px]" : "h-11 w-[50px]"} /></Link>
          <button type="button" onClick={() => { setTip(null); save({ mini: !mini, closed }); }} {...hint("Abrir menú")} aria-label={mini ? "Abrir menú" : "Encoger menú"} className="grid h-9 w-9 place-items-center rounded-xl text-mist transition-colors hover:bg-white/5 hover:text-ivory">
            {mini ? <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.7} /> : <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.7} />}
          </button>
        </div>

        <div className={clsx("space-y-2 pb-3", mini ? "px-4" : "px-3")}>
          <button type="button" onClick={() => setOpen("buscar")} {...hint("Buscar")} aria-label="Buscar" className={clsx("flex h-11 w-full items-center rounded-2xl border border-white/10 bg-white/[0.03] text-sm text-mist transition-colors hover:border-white/20 hover:text-ivory", mini ? "justify-center" : "gap-2.5 px-3.5")}>
            <Search className="h-[18px] w-[18px]" strokeWidth={1.7} />
            {!mini && <><span className="flex-1 text-left">Buscar</span><kbd className="font-sans text-xs text-mist">⌘K</kbd></>}
          </button>
          <div className="flex gap-2">
          {creator && (
            <button type="button" onClick={() => setOpen("crear")} {...hint("Crear")} aria-label="Crear" className="gold-squircle shine flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-transform duration-300 active:scale-[0.97]">
              <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} /> {!mini && "Crear"}
            </button>
          )}
          {!mini && <ScanButton variant="side" />}
          </div>
        </div>

        <nav ref={menu} aria-label="Menú del CRM" className={clsx("no-scrollbar flex-1 overflow-y-auto overscroll-contain pb-8 [mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]", mini ? "px-4" : "px-3")} onScroll={() => setTip(null)}>
          {groups.map((g, n) => {
            // Tablero y Agenda van primero y sueltos: no necesitan título.
            const titled = !mini && n > 0;
            const shut = titled && closed.includes(g.id);
            const waiting = g.items.reduce((s, i) => s + count(i), 0);
            const inside = g.items.some((i) => i.href === active);
            return (
              <div key={g.id} className={clsx(mini && n > 0 && "mt-2 border-t border-line pt-2")}>
                {titled && (
                  <button type="button" onClick={() => toggleGroup(g.id)} aria-expanded={!shut} aria-controls={`menu-${g.id}`} className="group mt-1 flex h-8 w-full items-center gap-2 rounded-lg px-3 text-xs font-medium text-mist transition-colors hover:text-ivory">
                    <span className={clsx("flex-1 text-left", shut && inside && "text-gold")}>{g.label}</span>
                    {shut && waiting > 0 && <Count n={waiting} />}
                    <ChevronDown className={clsx("h-3.5 w-3.5 transition-transform duration-300", shut ? "-rotate-90" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")} />
                  </button>
                )}
                <ul id={`menu-${g.id}`} hidden={shut}>
                  {g.items.map((i) => {
                    const on = i.href === active;
                    const c = count(i);
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href} aria-current={on ? "page" : undefined} aria-label={mini || c ? `${i.label}${c ? `, ${c} ${badgeHints[i.badge!]}` : ""}` : undefined} {...hint(i.label)}
                          className={clsx("relative flex scroll-my-10 items-center rounded-xl text-sm transition-colors", mini ? "h-10 justify-center" : "h-[34px] gap-3 px-3", on ? "bg-gold/[0.13] text-ivory" : "text-ivory/75 hover:bg-white/[0.04] hover:text-ivory")}
                        >
                          <i.icon className={clsx("h-[18px] w-[18px] shrink-0", on ? "text-gold" : "text-mist")} strokeWidth={on ? 2 : 1.7} />
                          {!mini && <span className="flex-1 truncate">{i.label}</span>}
                          {c > 0 && (mini ? <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-gold ring-2 ring-coal" /> : <Count n={c} />)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className={clsx("border-t border-line py-3", mini ? "px-4" : "px-3")}>
          <div className={clsx("flex items-center", mini ? "flex-col gap-1" : "gap-1 pl-2")}>
            <span {...hint(`${user.name} · ${roleNames[user.role]}`)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold/15 text-sm font-semibold text-gold">{user.name.slice(0, 1).toUpperCase()}</span>
            {!mini && <span className="ml-2 min-w-0 flex-1"><span className="block truncate text-sm">{user.name}</span><span className="block truncate text-xs text-mist">{roleNames[user.role]}</span></span>}
            <Link href="/" target="_blank" {...hint("Ver la página web")} title={mini ? undefined : "Ver la página web"} aria-label="Ver la página web" className="grid h-9 w-9 place-items-center rounded-xl text-mist transition-colors hover:bg-white/5 hover:text-ivory"><ExternalLink className="h-4 w-4" strokeWidth={1.7} /></Link>
            {!openAccess && <button type="button" title={mini ? undefined : "Cerrar sesión"} onClick={signOut} {...hint("Cerrar sesión")} className="grid h-9 w-9 place-items-center rounded-xl text-mist transition-colors hover:bg-white/5 hover:text-ivory" aria-label="Cerrar sesión"><LogOut className="h-4 w-4" /></button>}
          </div>
        </div>
      </aside>
      {mini && tip && <span aria-hidden className="pointer-events-none fixed left-[84px] z-50 hidden -translate-y-1/2 rounded-xl border border-white/10 bg-smoke px-3 py-2 text-xs whitespace-nowrap shadow-xl lg:block" style={{ top: tip.y }}>{tip.label}</span>}

      {/* Celular: barra superior y pestañas */}
      <header className="glass pt-safe fixed inset-x-0 top-0 z-40 border-b border-line lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/admin" aria-label="Tablero"><Logo compact /></Link>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setOpen("buscar")} aria-label="Buscar" className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] active:scale-90"><Search className="h-5 w-5" strokeWidth={1.8} /></button>
            <ScanButton variant="icon" />
          </div>
        </div>
      </header>
      <nav aria-label="Principal" className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line lg:hidden" style={{ paddingBottom: "var(--safe-bottom)" }}>
        <ul className={clsx("grid h-[var(--tabbar-h)]", creator ? "grid-cols-5" : "grid-cols-4")}>
          {tabs.slice(0, 2).map((i) => <Tab key={i.href} item={i} on={i.href === active} />)}
          {creator && (
            <li className="relative flex justify-center">
              <button type="button" onClick={() => setOpen("crear")} aria-label="Crear" className="gold-squircle shine absolute -top-5 grid h-[58px] w-[58px] place-items-center rounded-[20px] ring-4 ring-ink transition-transform duration-300 active:scale-90"><Plus className="h-7 w-7" strokeWidth={2.4} /></button>
              <span aria-hidden className="absolute bottom-2 text-[0.66rem] font-semibold text-gold-soft">Crear</span>
            </li>
          )}
          <Tab item={tabs[2]} on={tabs[2].href === active} />
          <li>
            <button type="button" onClick={() => setOpen("mas")} aria-label={badges.agenda + badges.consultas ? `Más, ${badges.agenda + badges.consultas} pendientes` : undefined} className={clsx("relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.66rem]", elsewhere ? "text-gold" : "text-mist")}>
              <MoreHorizontal className="h-[22px] w-[22px]" strokeWidth={elsewhere ? 2 : 1.6} /> Más
              {badges.agenda + badges.consultas > 0 && <span className="absolute top-2.5 left-1/2 ml-2 h-2 w-2 rounded-full bg-gold" />}
            </button>
          </li>
        </ul>
      </nav>

      <main className={clsx("px-4 pt-[calc(var(--safe-top)+4.75rem)] pb-[calc(var(--tabbar-h)+var(--safe-bottom)+1.5rem)] transition-[margin] duration-300 ease-[var(--ease-apple)] md:px-8 lg:pt-10 lg:pb-12", mini ? "lg:ml-[76px]" : "lg:ml-64")}>
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {open === "mas" && <MoreSheet onClose={close} user={user} active={active} badges={badges} signOut={openAccess ? undefined : signOut} />}
      {open === "crear" && <CreateSheet role={user.role} onClose={close} />}
      {open === "buscar" && <Command role={user.role} onClose={close} />}
    </div>
  );
}

const Count = ({ n }: { n: number }) => <span className="min-w-5 rounded-full bg-gold px-1.5 py-0.5 text-center text-[0.68rem] leading-none font-bold text-ink tabular-nums">{n > 99 ? "99+" : n}</span>;

function Tab({ item: i, on }: { item: NavItem; on: boolean }) {
  return (
    <li>
      <Link href={i.href} aria-current={on ? "page" : undefined} className={clsx("flex h-full flex-col items-center justify-center gap-1 text-[0.66rem]", on ? "text-gold" : "text-mist")}>
        <i.icon className="h-[22px] w-[22px]" strokeWidth={on ? 2 : 1.6} /> {i.label}
      </Link>
    </li>
  );
}

/** Celular: el mismo menú por áreas, completo y sin tener que abrir y cerrar grupos. */
function MoreSheet({ onClose, user, active, badges, signOut }: { onClose: () => void; user: U; active?: string; badges: Badges; signOut?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog
      ref={ref} aria-label="Menú"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-white/10 bg-coal text-ivory rise backdrop:bg-black/65 backdrop:backdrop-blur-sm lg:hidden"
    >
      <div className="p-4 pb-[calc(var(--safe-bottom)+1.25rem)]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20" />
        <div className="mb-2 flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold/15 font-semibold text-gold">{user.name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{user.name}</span><span className="block truncate text-xs text-mist">{roleNames[user.role]}</span></span>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full bg-white/5 text-mist"><X className="h-4 w-4" /></button>
        </div>
        {visibleGroups(user.role).map((g) => (
          <section key={g.id} className="mt-4">
            <h2 className="mb-2 px-1 text-xs font-medium text-mist">{g.label}</h2>
            <ul className="grid grid-cols-3 gap-2">
              {g.items.map((i) => {
                const c = i.badge ? badges[i.badge] : 0;
                const on = i.href === active;
                return (
                  <li key={i.href}>
                    <Link href={i.href} onClick={onClose} aria-current={on ? "page" : undefined} className={clsx("relative flex h-full min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border px-1.5 py-3 text-center text-xs leading-tight active:scale-[0.97]", on ? "border-gold/40 bg-gold/[0.12]" : "border-line bg-white/[0.03]")}>
                      <i.icon className="h-6 w-6 text-gold" strokeWidth={1.6} /> {i.label}
                      {c > 0 && <span className="absolute top-2 right-2"><Count n={c} /></span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="mt-5 flex gap-2">
          <Link href="/" className="btn btn-ghost btn-sm !min-h-11 flex-1"><ExternalLink className="h-4 w-4" /> Página web</Link>
          {signOut && <button type="button" onClick={signOut} className="btn btn-danger btn-sm !min-h-11 flex-1"><LogOut className="h-4 w-4" /> Salir</button>}
        </div>
      </div>
    </dialog>
  );
}
