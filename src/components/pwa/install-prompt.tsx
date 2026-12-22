"use client";
import { useEffect, useState } from "react";
import { Share, Plus, X, Download } from "lucide-react";
import { LogoMark } from "@/components/site/logo";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "lfc_install_dismissed";

/**
 * Invitación a instalar la app: botón nativo en Android/Chrome y guía
 * "Compartir → Agregar a inicio" en iPhone/iPad (Safari no ofrece API).
 */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    const dismissed = Number(localStorage.getItem(KEY) ?? 0);
    if (standalone || Date.now() - dismissed < 1000 * 60 * 60 * 24 * 14) return;
    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
    const onBip = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setTimeout(() => setShow(true), 12000);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    let id: ReturnType<typeof setTimeout> | undefined;
    if (isIos) {
      id = setTimeout(() => {
        setIos(true);
        setShow(true);
      }, 15000);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      if (id) clearTimeout(id);
    };
  }, []);

  if (!show || (!evt && !ios)) return null;
  const close = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setShow(false);
  };

  return (
    <div className="fixed inset-x-3 top-[calc(var(--safe-top)+68px)] z-[55] animate-fade-up md:hidden">
      <div className="glass card flex items-center gap-3 p-3.5 shadow-2xl shadow-black/60">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-gradient-to-b from-smoke to-ink ring-1 ring-white/10">
          <LogoMark className="h-6 w-8" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Instale la app</p>
          {ios ? (
            <p className="text-xs leading-snug text-mist">
              Toque <Share className="inline h-3.5 w-3.5 -translate-y-px" /> y luego{" "}
              <span className="whitespace-nowrap">«Agregar a inicio» <Plus className="inline h-3.5 w-3.5" /></span>
            </p>
          ) : (
            <p className="text-xs text-mist">Acceso directo, pantalla completa y modo sin conexión.</p>
          )}
        </div>
        {evt && (
          <button
            className="btn btn-gold btn-sm"
            onClick={async () => {
              await evt.prompt();
              await evt.userChoice;
              close();
            }}
          >
            <Download className="h-4 w-4" /> Instalar
          </button>
        )}
        <button aria-label="Cerrar" onClick={close} className="grid h-8 w-8 place-items-center rounded-full text-mist hover:bg-white/5">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
