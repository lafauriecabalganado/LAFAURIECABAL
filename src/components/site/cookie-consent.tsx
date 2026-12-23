"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import { CONSENT_COOKIE, CONSENT_VERSION, parseConsent, type Consent } from "@/lib/consent";

const EVENT = "lfc:open-consent";

function readConsent() {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.split("=")[1];
  return parseConsent(raw);
}

function writeConsent(c: Omit<Consent, "v" | "necessary" | "at">) {
  const value: Consent = { v: CONSENT_VERSION, necessary: true, ...c, at: new Date().toISOString() };
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent("lfc:consent", { detail: value }));
}

export function CookieSettingsButton() {
  return (
    <button type="button" className="hover:text-ivory" onClick={() => window.dispatchEvent(new Event(EVENT))}>
      Preferencias de cookies
    </button>
  );
}

/** Banner de consentimiento (Ley 1581 de 2012): nada analítico se activa sin aceptación expresa. */
export function CookieConsent() {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const c = readConsent();
    if (!c) {
      const id = setTimeout(() => setOpen(true), 900);
      return () => clearTimeout(id);
    }
    const reopen = () => {
      const cur = readConsent();
      setAnalytics(cur?.analytics ?? true);
      setMarketing(cur?.marketing ?? false);
      setDetail(true);
      setOpen(true);
    };
    window.addEventListener(EVENT, reopen);
    return () => window.removeEventListener(EVENT, reopen);
  }, [open]);

  if (!open) return null;
  const save = (a: boolean, m: boolean) => {
    writeConsent({ analytics: a, marketing: m });
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Preferencias de cookies"
      className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+12px)] z-[60] animate-fade-up md:inset-x-auto md:right-6 md:bottom-6 md:w-[420px]"
    >
      <div className="card bg-[rgb(16_15_13/0.96)] p-5 shadow-2xl shadow-black/60 backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold/12 text-gold">
            <Cookie className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">Su privacidad, primero</p>
            <p className="mt-1 text-sm leading-relaxed text-mist">
              Usamos cookies necesarias para el funcionamiento y, con su permiso, cookies analíticas propias para saber qué
              ejemplares y razas interesan más. No vendemos sus datos.{" "}
              <Link href="/cookies" className="text-gold underline-offset-4 hover:underline">Más información</Link>
            </p>
          </div>
        </div>

        {detail && (
          <div className="mt-4 space-y-2">
            {[
              { k: "n", label: "Necesarias", desc: "Sesión, seguridad y sus preferencias.", value: true, set: undefined },
              { k: "a", label: "Analíticas", desc: "Páginas y ejemplares más vistos (sin datos personales).", value: analytics, set: setAnalytics },
              { k: "m", label: "Marketing", desc: "Medición de campañas y anuncios.", value: marketing, set: setMarketing },
            ].map((o) => (
              <label key={o.k} className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.03] p-3">
                <span>
                  <span className="block text-sm font-medium">{o.label}</span>
                  <span className="block text-xs text-mist">{o.desc}</span>
                </span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-[#c8a15a]"
                  checked={o.value}
                  disabled={!o.set}
                  onChange={(e) => o.set?.(e.target.checked)}
                />
              </label>
            ))}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          {detail ? (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => save(false, false)}>Solo necesarias</button>
              <button className="btn btn-gold btn-sm" onClick={() => save(analytics, marketing)}>Guardar</button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setDetail(true)}>Configurar</button>
              <button className="btn btn-gold btn-sm" onClick={() => save(true, false)}>Aceptar analíticas</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
