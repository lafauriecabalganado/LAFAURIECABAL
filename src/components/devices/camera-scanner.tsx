"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, X } from "lucide-react";

type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };

/** Detector nativo (Chrome, Android, macOS) o zxing-wasm servido desde este mismo sitio (Safari / iPhone, Firefox). */
async function makeDetector(): Promise<Detector> {
  if (window.BarcodeDetector) {
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      if (formats.length) return new window.BarcodeDetector();
    } catch {
      /* se usa zxing */
    }
  }
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({
    overrides: { locateFile: (p: string, prefix: string) => (p.endsWith(".wasm") ? "/vendor/zxing_reader.wasm" : prefix + p) },
  });
  return new BarcodeDetector({
    formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "itf", "data_matrix", "pdf417", "upc_a"],
  }) as unknown as Detector;
}

export function CameraScanner({ title, onDetect, onClose }: { title?: string; onDetect: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const detector = await makeDetector();
        setReady(true);
        const tick = async () => {
          if (!alive || done.current) return;
          if (v.readyState >= 2) {
            const codes = await detector.detect(v).catch(() => []);
            const hit = codes.find((c) => c.rawValue?.trim());
            if (hit) {
              done.current = true;
              navigator.vibrate?.(60);
              onDetect(hit.rawValue.trim());
              return;
            }
          }
          timer = setTimeout(tick, 180);
        };
        tick();
      } catch (e) {
        const name = (e as Error).name;
        setError(
          name === "NotAllowedError"
            ? "Permiso de cámara denegado. Actívelo en la configuración del navegador."
            : name === "NotFoundError"
              ? "No se encontró una cámara en este equipo."
              : "No se pudo abrir la cámara.",
        );
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetect]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/85 p-4 backdrop-blur-xl" role="dialog" aria-modal="true" aria-label="Escanear con la cámara">
      <div className="slide-up w-full max-w-md">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="eyebrow">Cámara</p>
            <p className="font-display text-2xl">{title ?? "Escanee un código"}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="glass grid h-11 w-11 place-items-center rounded-full border border-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative aspect-[3/4] overflow-hidden rounded-[28px] border border-white/10 bg-graphite shadow-[0_40px_120px_-30px_rgb(200_161_90_/_0.45)] sm:aspect-square">
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
          {/* Marco con esquinas doradas y láser */}
          <div className="pointer-events-none absolute inset-[12%]">
            {["left-0 top-0 border-l-2 border-t-2 rounded-tl-2xl", "right-0 top-0 border-r-2 border-t-2 rounded-tr-2xl", "left-0 bottom-0 border-l-2 border-b-2 rounded-bl-2xl", "right-0 bottom-0 border-r-2 border-b-2 rounded-br-2xl"].map((c) => (
              <span key={c} className={`absolute h-10 w-10 border-gold-soft ${c}`} />
            ))}
            {ready && <span className="laser" />}
          </div>
          {!ready && !error && (
            <div className="absolute inset-0 grid place-items-center text-sm text-mist">
              <span className="flex items-center gap-2"><Camera className="h-4 w-4 animate-pulse" /> Abriendo cámara…</span>
            </div>
          )}
          {error && <div className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-bad">{error}</div>}
        </div>
        <p className="mt-4 text-center text-xs text-mist">QR, código de barras de chapetas, pajillas, termos o documentos. Mantenga el código dentro del marco.</p>
      </div>
    </div>,
    document.body,
  );
}
