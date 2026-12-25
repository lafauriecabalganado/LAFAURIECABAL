"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { ArrowUpRight, Fingerprint } from "lucide-react";
import { Logo } from "./logo";
import { headerItems } from "./nav-items";

export function Header({ member = null }: { member?: { name: string } | null }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={clsx(
        "pt-safe fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled ? "glass border-b border-line" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 md:h-16 md:px-8">
        <Link href="/" aria-label="LAFAURIE CABAL, inicio">
          <Logo compact />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
          {headerItems.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={clsx(
                "rounded-full px-3 py-2 text-sm lg:px-4 transition-colors",
                pathname.startsWith(i.href) ? "text-ivory" : "text-mist hover:text-ivory",
              )}
            >
              {i.label}
            </Link>
          ))}
          <Link
            href={member ? "/admin" : "/login"}
            className="glow-border group ml-3 inline-flex items-center gap-2.5 rounded-full py-1 pr-3.5 pl-1 text-sm text-ivory transition-transform duration-500 ease-[var(--ease-apple)] hover:scale-[1.03] active:scale-95"
          >
            <span className="gold-squircle shine relative grid h-8 w-8 place-items-center rounded-full text-[0.8rem] font-bold">
              {member ? member.name.slice(0, 1).toUpperCase() : <Fingerprint className="h-4 w-4" strokeWidth={2.2} />}
            </span>
            <span className="leading-tight">
              <span className="block text-[0.6rem] tracking-[0.18em] text-gold uppercase">{member ? "Sesión activa" : "Equipo"}</span>
              <span className="block text-[0.82rem]">{member ? "Abrir CRM" : "Ingresar al CRM"}</span>
            </span>
            {member ? (
              <span className="ml-0.5 h-2 w-2 rounded-full bg-ok shadow-[0_0_10px_2px_rgba(127,182,133,0.6)]" />
            ) : (
              <ArrowUpRight className="h-4 w-4 text-mist transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold" />
            )}
          </Link>
          <Link href="/contacto" className="btn btn-gold btn-sm ml-2">
            Cotizar genética
          </Link>
        </nav>
        <Link href="/contacto" className="btn btn-gold btn-sm md:hidden">
          Cotizar
        </Link>
      </div>
    </header>
  );
}
