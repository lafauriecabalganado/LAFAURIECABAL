import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, Inbox, MousePointerClick, Receipt, ShieldCheck, Wallet } from "lucide-react";
import { LinkShare } from "@/components/agents/link-share";
import { Logo } from "@/components/site/logo";
import { brand, siteUrl } from "@/lib/brand";
import { clientIp, hashIp } from "@/lib/crypto";
import { formatCop, formatDate } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";
import { commissionLabels, formatPct } from "@/lib/referral";
import { getPortal } from "@/server/agents";
import { listAnimals } from "@/server/services";

export const metadata: Metadata = {
  title: "Mi panel de comisiones",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

const statusStyle: Record<string, string> = {
  proyectada: "bg-white/10 text-mist",
  por_pagar: "bg-gold/15 text-gold",
  pagada: "bg-ok/15 text-ok",
  anulada: "bg-bad/10 text-bad line-through",
};

/** Panel privado del comisionista: sin usuario ni contraseña, protegido por un token largo y aleatorio. */
export default async function AgentPortal({ params }: { params: Promise<{ token: string }> }) {
  const ip = hashIp(clientIp(await headers()));
  if (!rateLimit(`portal:${ip}`, 30, 60_000).ok) notFound();
  const { token } = await params;
  const p = await getPortal(token);
  if (!p) notFound();
  const animals = await listAnimals({ publishedOnly: true, limit: 500 });
  const m = p.metrics;
  const first = p.agent.fullName.split(" ")[0];

  const tiles = [
    { label: "Visitas por su link", value: String(m.clicks), hint: `${m.clicks30} en 30 días`, icon: MousePointerClick },
    { label: "Consultas", value: String(m.inquiries), hint: "Personas que escribieron", icon: Inbox },
    { label: "Ventas cerradas", value: String(m.sales), hint: formatCop(m.salesValue), icon: Receipt },
    { label: "En camino", value: formatCop(m.commissions.proyectada), hint: "Ventas en negociación", icon: Clock3 },
  ];

  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-5 pt-[calc(var(--safe-top)+1.5rem)] pb-16 md:px-8">
      <header className="flex items-center justify-between">
        <Logo />
        <span className="chip"><ShieldCheck className="h-3.5 w-3.5 text-gold" /> Panel personal</span>
      </header>

      <section className="relative mt-8 overflow-hidden rounded-[34px] border border-gold/20 bg-[radial-gradient(120%_120%_at_0%_0%,rgb(200_161_90_/_0.18),transparent_55%)] p-6 md:p-10">
        <p className="eyebrow">Asesor comercial · {formatPct(p.agent.commissionBps)} por venta</p>
        <h1 className="font-display mt-3 text-4xl leading-tight md:text-6xl">Hola, {first}.</h1>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl bg-black/30 p-5 ring-1 ring-gold/25">
            <p className="flex items-center gap-2 text-xs text-mist"><Wallet className="h-4 w-4 text-gold" /> Por cobrar</p>
            <p className="font-display mt-2 text-4xl tabular-nums text-gold md:text-5xl">{formatCop(m.commissions.por_pagar)}</p>
          </div>
          <div className="rounded-3xl bg-black/30 p-5 ring-1 ring-white/10">
            <p className="flex items-center gap-2 text-xs text-mist"><CheckCircle2 className="h-4 w-4 text-ok" /> Ya cobrado</p>
            <p className="font-display mt-2 text-4xl tabular-nums md:text-5xl">{formatCop(m.commissions.pagada)}</p>
          </div>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="card p-4">
            <x.icon className="h-4 w-4 text-gold" strokeWidth={1.7} />
            <p className="font-display mt-3 text-2xl tabular-nums">{x.value}</p>
            <p className="text-xs text-mist">{x.label}</p>
            <p className="text-[0.65rem] text-dim">{x.hint}</p>
          </div>
        ))}
      </div>

      <section className="card mt-6 p-5 md:p-7">
        <h2 className="eyebrow mb-1">Comparta y gane</h2>
        <p className="mb-5 text-sm text-mist">
          Envíe su link por WhatsApp o muestre el QR. Toda persona que entre por él y compre en los siguientes 60 días queda a su nombre.
        </p>
        <LinkShare base={siteUrl} code={p.agent.code} brandName={brand.name} animals={animals.items.map((x) => ({ slug: x.slug, name: x.name, breed: x.breed.name }))} />
      </section>

      <section className="card mt-6 p-5 md:p-7">
        <h2 className="eyebrow mb-5">Mis comisiones</h2>
        {p.commissions.length ? (
          <ul className="divide-y divide-line">
            {p.commissions.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.animal}</p>
                  <p className="text-xs text-dim">
                    {c.client} · {formatDate(c.saleDate)} · {formatPct(c.rateBps)} de {formatCop(c.baseCop)}
                    {c.paidAt ? ` · pagada el ${formatDate(c.paidAt)}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatCop(c.amountCop)}</p>
                  <span className={`chip !border-0 !py-0.5 text-[0.65rem] ${statusStyle[c.status]}`}>{commissionLabels[c.status]}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-dim">Cuando una persona que llegó por su link compre, verá aquí su comisión.</p>
        )}
        <p className="mt-5 text-xs leading-relaxed text-dim">
          «En camino»: venta cotizada o reservada. «Por cobrar»: el cliente ya pagó y {brand.name} le transferirá su comisión. Este enlace es personal: no lo comparta.
        </p>
      </section>
    </main>
  );
}
