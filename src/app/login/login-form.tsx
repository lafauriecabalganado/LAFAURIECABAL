"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, Mail, ArrowBigUp } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Phase = "idle" | "pending" | "success";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const fieldWrap =
    "group relative flex items-center rounded-2xl border border-white/10 bg-white/[0.04] transition-all duration-300 focus-within:border-gold/60 focus-within:bg-white/[0.06] focus-within:shadow-[0_0_0_4px_rgba(200,161,90,0.12)]";

  return (
    <form
      key={shakeKey}
      className={clsx("glass rounded-[28px] border border-white/10 p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:p-6", shakeKey > 0 && "shake")}
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setPhase("pending");
        setError(null);
        const { error } = await authClient.signIn.email({
          email: String(fd.get("email")),
          password: String(fd.get("password")),
        });
        if (error) {
          setPhase("idle");
          setError(error.status === 429 ? "Demasiados intentos. Espere unos minutos e intente de nuevo." : "Correo o contraseña incorrectos.");
          setShakeKey((k) => k + 1);
          return;
        }
        setPhase("success");
        setTimeout(() => {
          router.replace(next);
          router.refresh();
        }, 650);
      }}
    >
      <label htmlFor="email" className="mb-2 block text-xs font-medium text-mist">Correo</label>
      <div className={fieldWrap}>
        <Mail className="ml-4 h-[18px] w-[18px] shrink-0 text-dim transition-colors group-focus-within:text-gold" />
        <input
          id="email" name="email" type="email" autoComplete="username" required autoFocus
          placeholder="nombre@lafauriecabal.co"
          className="h-14 w-full bg-transparent px-3 text-[0.95rem] text-ivory outline-none placeholder:text-dim"
        />
      </div>

      <label htmlFor="password" className="mt-4 mb-2 block text-xs font-medium text-mist">Contraseña</label>
      <div className={fieldWrap}>
        <LockKeyhole className="ml-4 h-[18px] w-[18px] shrink-0 text-dim transition-colors group-focus-within:text-gold" />
        <input
          id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required
          placeholder="••••••••••••"
          onKeyUp={(ev) => setCaps(ev.getModifierState("CapsLock"))}
          onBlur={() => setCaps(false)}
          className="h-14 w-full bg-transparent px-3 text-[0.95rem] text-ivory outline-none placeholder:text-dim"
        />
        <button type="button" onClick={() => setShow((s) => !s)} className="mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mist hover:bg-white/5 hover:text-ivory" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>
          {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      </div>
      {caps && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-warn"><ArrowBigUp className="h-3.5 w-3.5" /> Bloq Mayús está activado</p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-bad/25 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>
      )}

      <button
        disabled={phase !== "idle"}
        className={clsx(
          "relative mt-6 flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl text-[0.95rem] font-semibold transition-all duration-500 ease-[var(--ease-apple)] active:scale-[0.98] disabled:cursor-default",
          phase === "success" ? "bg-ok text-ink" : "gold-squircle shine",
        )}
      >
        {phase === "idle" && <>Ingresar <ArrowRight className="h-[18px] w-[18px]" /></>}
        {phase === "pending" && <><Loader2 className="h-[18px] w-[18px] animate-spin" /> Verificando…</>}
        {phase === "success" && <><Check className="pop h-5 w-5" strokeWidth={3} /> Acceso concedido</>}
      </button>
    </form>
  );
}
