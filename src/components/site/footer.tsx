import Link from "next/link";
import { brand } from "@/lib/brand";
import type { SiteContent } from "@/lib/site-content";
import { Logo } from "./logo";
import { CookieSettingsButton } from "./cookie-consent";

export function Footer({ content }: { content: SiteContent }) {
  const socials = Object.entries(content.social).filter(([, url]) => url);
  return (
    <footer className="border-t border-line bg-coal pb-tabbar md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-mist">{brand.description}</p>
          <div className="mt-6 space-y-1.5 text-sm text-mist">
            <p><a href={`mailto:${content.contact.email}`} className="hover:text-ivory">{content.contact.email}</a> · {content.contact.phone}</p>
            {content.contact.address && <p>{content.contact.address}</p>}
          </div>
          {socials.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {socials.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="chip !px-3.5 !py-2 capitalize hover:!border-gold/40 hover:!text-gold">
                  {name}
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="eyebrow mb-4">Explorar</p>
          <ul className="space-y-2.5 text-sm text-mist">
            <li><Link href="/catalogo" className="hover:text-ivory">Catálogo</Link></li>
            <li><Link href="/donadoras" className="hover:text-ivory">Donadoras</Link></li>
            <li><Link href="/donadoras/ofrecer" className="hover:text-ivory">Ofrecer mi donadora</Link></li>
            <li><Link href="/servicios" className="hover:text-ivory">Servicios</Link></li>
            <li><Link href="/razas" className="hover:text-ivory">Razas</Link></li>
            <li><Link href="/contacto" className="hover:text-ivory">Contacto</Link></li>
            <li><Link href="/desarrolladores" className="hover:text-ivory">API para desarrolladores</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Legal</p>
          <ul className="space-y-2.5 text-sm text-mist">
            <li><Link href="/privacidad" className="hover:text-ivory">Tratamiento de datos</Link></li>
            <li><Link href="/cookies" className="hover:text-ivory">Política de cookies</Link></li>
            <li><Link href="/creditos" className="hover:text-ivory">Créditos de fotografías</Link></li>
            <li><CookieSettingsButton /></li>
            <li><Link href="/login" className="hover:text-ivory">Acceso CRM</Link></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-2 border-t border-line px-5 py-6 text-xs text-dim md:flex-row md:justify-between md:px-8">
        <p>© {new Date().getFullYear()} {brand.name}. Todos los derechos reservados.</p>
        <p>{brand.tagline} · Hecho en Colombia</p>
      </div>
    </footer>
  );
}
