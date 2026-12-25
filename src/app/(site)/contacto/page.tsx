import { PageBackdrop } from "@/components/media/page-backdrop";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { InquiryForm } from "@/components/site/inquiry-form";
import { isService } from "@/lib/offer";
import { whatsappLink } from "@/lib/site-content";
import { getSiteContent } from "@/server/site-content";

export const metadata = { title: "Contacto", description: "Asesoría genética personalizada para su hato." };

export default async function Contacto({ searchParams }: PageProps<"/contacto">) {
  const [content, sp] = await Promise.all([getSiteContent(), searchParams]);
  const c = content.contact;
  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="contacto" />
      <section className="mx-auto grid max-w-7xl gap-12 px-5 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div>
          <p className="eyebrow animate-fade-up">Contacto</p>
          <h1 className="font-display mt-3 text-5xl leading-[0.95] animate-fade-up md:text-7xl">
            Diseñemos su <span className="text-gold-gradient italic">programa genético.</span>
          </h1>
          <p className="mt-6 max-w-md text-mist animate-fade-up">
            Cuéntenos su sistema de producción, región y objetivos. Le recomendamos la combinación de razas, reproductores y
            tecnología reproductiva adecuada.
          </p>
          <div className="mt-10 space-y-3">
            {[
              { icon: MessageCircle, label: "WhatsApp", value: c.phone, href: whatsappLink(content) },
              { icon: Phone, label: "Teléfono", value: c.phone, href: `tel:${c.phone.replace(/[^\d+]/g, "")}` },
              { icon: Mail, label: "Correo", value: c.email, href: `mailto:${c.email}` },
              ...(c.address ? [{ icon: MapPin, label: "Ubicación", value: c.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` }] : []),
              ...(c.hours ? [{ icon: Clock, label: "Horario", value: c.hours, href: "" }] : []),
            ].map((c) => (
              <a key={c.label} href={c.href || undefined} className="card flex items-center gap-4 p-4 transition-colors hover:border-gold/30" target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gold/10 text-gold"><c.icon className="h-5 w-5" /></span>
                <span>
                  <span className="block text-xs text-dim">{c.label}</span>
                  <span className="block font-medium">{c.value}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
        <div className="card p-6 md:p-10">
          <InquiryForm full service={isService(sp.servicio) ? sp.servicio : undefined} />
        </div>
      </section>
      <div className="h-24" />
    </div>
  );
}
