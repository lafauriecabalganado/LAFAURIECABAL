import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, Fingerprint, ShieldCheck, Lock, Activity } from "lucide-react";
import { LoginForm } from "./login-form";
import { LogoMark } from "@/components/site/logo";
import { DnaHelix } from "@/components/motion/dna-helix";
import { getCurrentUser } from "@/server/session";
import { brand } from "@/lib/brand";

export const metadata = { title: "Acceso CRM", robots: { index: false } };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("es-CO", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default async function Login({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/admin");
  const next = (await searchParams).next;
  const safeNext = typeof next === "string" && /^\/admin(\/[\w\-/]*)?$/.test(next) ? next : "/admin";

  return (
    <main className="relative min-h-dvh overflow-hidden bg-ink lg:grid lg:grid-cols-[1.15fr_1fr]">
      {/* Visual: fotografía con movimiento lento */}
      <section className="relative h-[42svh] overflow-hidden [mask-image:linear-gradient(180deg,#000_45%,transparent)] lg:h-auto lg:[mask-image:linear-gradient(90deg,#000_55%,transparent)]">
        <Image src="/images/razas/brahman-blanco.jpg" alt="" fill priority sizes="(min-width:1024px) 55vw, 100vw" className="kenburns object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,7,7,0.55),rgba(7,7,7,0.25)_40%,#070707)] lg:hidden" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(7,7,7,0.35),rgba(7,7,7,0.35)_45%,rgba(7,7,7,0.85)_80%,#070707)] lg:block" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(0deg,#070707,transparent_45%)] lg:block" />
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_100%,rgba(200,161,90,0.25),transparent)]" />
        <div className="absolute inset-x-10 bottom-14 hidden max-w-lg lg:block">
          <p className="eyebrow rise">Plataforma comercial</p>
          <p className="font-display rise mt-4 text-6xl leading-[0.98] font-light [animation-delay:120ms]">
            Cada registro, <span className="text-gold-gradient italic">una decisión genética.</span>
          </p>
          <div className="rise mt-8 flex flex-wrap gap-2 [animation-delay:240ms]">
            {["Inventario genético", "Clientes 360°", "Ventas en tiempo real", "Analítica de la web"].map((t) => (
              <span key={t} className="glass rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-ivory/90">{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Formulario */}
      <section className="relative -mt-28 flex justify-center px-5 pb-12 lg:mt-0 lg:items-center lg:px-12">
        <DnaHelix className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-25 lg:block" />
        <div className="relative w-full max-w-[400px]">
          <div className="rise flex flex-col items-center text-center">
            <span className="pulse-ring rounded-[26px]">
              <span className="grid h-[84px] w-[84px] place-items-center rounded-[26px] bg-gradient-to-b from-smoke to-ink shadow-[0_20px_60px_-15px_rgba(200,161,90,0.55)] ring-1 ring-gold/30">
                <LogoMark className="h-10 w-14" />
              </span>
            </span>
            <p className="mt-7 text-sm text-gold">{greeting()}</p>
            <h1 className="font-display mt-1 text-[2.4rem] leading-none">Bienvenido al CRM</h1>
            <p className="mt-3 text-sm text-mist">{brand.name} · acceso exclusivo para el equipo.</p>
          </div>
          <div className="rise mt-8 [animation-delay:120ms]">
            <LoginForm next={safeNext} />
          </div>
          <ul className="rise mt-8 grid grid-cols-3 gap-2 text-center text-[0.68rem] text-dim [animation-delay:240ms]">
            {[
              { icon: Lock, t: "Conexión cifrada" },
              { icon: ShieldCheck, t: "Intentos limitados" },
              { icon: Activity, t: "Actividad auditada" },
            ].map(({ icon: Icon, t }) => (
              <li key={t} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-white/[0.02] px-2 py-3">
                <Icon className="h-4 w-4 text-gold/80" strokeWidth={1.7} /> {t}
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-dim">
            <Fingerprint className="h-3.5 w-3.5" /> En el celular, su llavero guarda el acceso con Face ID o huella.
          </p>
        </div>
      </section>

      <Link
        href="/"
        className="glass absolute top-[calc(var(--safe-top)+1rem)] left-4 z-10 inline-flex items-center gap-1 rounded-full border border-white/10 py-2 pr-4 pl-2.5 text-sm text-ivory/90 transition-colors hover:text-ivory"
      >
        <ChevronLeft className="h-4 w-4" /> Sitio
      </Link>
    </main>
  );
}
