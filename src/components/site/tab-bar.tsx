"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Fingerprint, LayoutDashboard } from "lucide-react";
import { navItems } from "./nav-items";

/** Barra de pestañas inferior tipo iOS (solo móvil). */
export function TabBar({ member = null }: { member?: { name: string } | null }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <nav
      aria-label="Navegación inferior"
      className="glass fixed inset-x-0 bottom-0 z-50 border-t border-line md:hidden"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="mx-auto grid h-[var(--tabbar-h)] max-w-md grid-cols-5">
        {navItems.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className={clsx(
                "flex h-full flex-col items-center justify-center gap-1 text-[0.66rem] font-medium transition-colors active:scale-95",
                active(href) ? "text-gold" : "text-mist",
              )}
              aria-current={active(href) ? "page" : undefined}
            >
              <span
                className={clsx(
                  "grid h-8 w-12 place-items-center rounded-full transition-all duration-500 ease-[var(--ease-apple)]",
                  active(href) && "bg-gold/12",
                )}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active(href) ? 2.1 : 1.6} />
              </span>
              {label}
            </Link>
          </li>
        ))}
        {/* Acceso al CRM: ícono de app dorado con destello */}
        <li>
          <Link
            href={member ? "/admin" : "/login"}
            className="flex h-full flex-col items-center justify-center gap-1 text-[0.66rem] font-semibold text-gold-soft transition-transform duration-300 active:scale-90"
            aria-label={member ? "Abrir CRM" : "Ingresar al CRM"}
          >
            <span className="relative">
              <span className="gold-squircle shine grid h-8 w-8 place-items-center rounded-[10px]">
                {member ? <LayoutDashboard className="h-[17px] w-[17px]" strokeWidth={2.3} /> : <Fingerprint className="h-[18px] w-[18px]" strokeWidth={2.2} />}
              </span>
              {member && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-[#0d0d0c]" />}
            </span>
            {member ? "CRM" : "Equipo"}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
