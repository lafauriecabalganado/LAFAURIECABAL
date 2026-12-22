"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import QRCode from "qrcode";
import { Check, Copy, Download, MessageCircle, QrCode, Share2 } from "lucide-react";
import { referralUrl } from "@/lib/referral";

type AnimalOpt = { slug: string; name: string; breed: string };

/**
 * Generador de links del comisionista: elige destino (todo el sitio o un ejemplar),
 * copia, comparte por WhatsApp o el menú del celular, y descarga el código QR.
 */
export function LinkShare({ base, code, animals, brandName }: { base: string; code: string; animals: AnimalOpt[]; brandName: string }) {
  const [slug, setSlug] = useState("");
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const animal = animals.find((a) => a.slug === slug);
  const url = referralUrl(base, code, slug || null);
  const message = useMemo(
    () => (animal ? `Le comparto ${animal.name} (${animal.breed}) de ${brandName}. Vea fotos, videos y genética aquí: ${url}` : `Conozca la genética bovina de ${brandName}: ejemplares, embriones y pajillas. ${url}`),
    [animal, url, brandName],
  );

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { margin: 1, width: 520, errorCorrectionLevel: "M", color: { dark: "#0c0b09", light: "#f4efe4" } }).then((d) => alive && setQr(d));
    return () => { alive = false; };
  }, [url]);

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_auto]">
      <div className="min-w-0 space-y-4">
        <div>
          <label className="label" htmlFor={`dest-${code}`}>¿A dónde lleva el link?</label>
          <select id={`dest-${code}`} value={slug} onChange={(e) => setSlug(e.target.value)} className="field">
            <option value="">Todo el sitio (inicio)</option>
            {animals.map((a) => <option key={a.slug} value={a.slug}>{a.name} · {a.breed}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 p-2 pl-4">
          <span className="min-w-0 flex-1 truncate font-mono text-sm text-ivory">{url.replace(/^https?:\/\//, "")}</span>
          <button type="button" onClick={copy} className={clsx("btn btn-sm shrink-0 transition-colors", copied ? "bg-ok/20 text-ok" : "btn-gold")}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          {canShare && (
            <button type="button" onClick={() => navigator.share({ title: brandName, text: message, url }).catch(() => {})} className="btn btn-ghost btn-sm">
              <Share2 className="h-4 w-4" /> Compartir
            </button>
          )}
          {qr && (
            <a href={qr} download={`link-${code}${slug ? `-${slug}` : ""}.png`} className="btn btn-ghost btn-sm">
              <Download className="h-4 w-4" /> Descargar QR
            </a>
          )}
        </div>
        <p className="text-xs leading-relaxed text-dim">Mensaje para WhatsApp: «{message}»</p>
      </div>
      <div className="mx-auto w-44 shrink-0 md:w-48">
        <div className="relative aspect-square overflow-hidden rounded-[26px] bg-[#f4efe4] p-2 shadow-[0_30px_80px_-30px_rgb(200_161_90_/_0.55)] ring-1 ring-gold/30">
          {qr ? <img src={qr} alt={`Código QR de ${url}`} className="h-full w-full" /> : <QrCode className="m-auto h-10 w-10 text-black/30" />}
        </div>
        <p className="mt-2 text-center text-[0.65rem] text-dim">Para ferias, tarjetas y afiches</p>
      </div>
    </div>
  );
}
