"use client";
import { FileDown, MessageCircle } from "lucide-react";

/** Imprimir / guardar en PDF y enviar los datos por WhatsApp. */
export function SheetActions({ message, fileName, phone }: { message: string; fileName: string; phone?: string | null }) {
  const print = () => {
    // El navegador usa el título de la página como nombre del PDF.
    const title = document.title;
    document.title = fileName;
    window.addEventListener("afterprint", () => { document.title = title; }, { once: true });
    window.print();
  };
  return (
    <>
      <a href={`https://wa.me/${phone ?? ""}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
      <button type="button" onClick={print} className="btn btn-gold btn-sm"><FileDown className="h-4 w-4" /> Guardar PDF</button>
    </>
  );
}
