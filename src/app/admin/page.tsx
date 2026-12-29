import Link from "next/link";
import { count, eq, min } from "drizzle-orm";
import { Plus, Receipt } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { BiShell, type View } from "@/components/bi/shell";
import { Clients } from "@/components/bi/views/clients";
import { Finance } from "@/components/bi/views/finance";
import { Summary } from "@/components/bi/views/summary";
import { WebView } from "@/components/bi/views/web";
import { db, t } from "@/db";
import { isRange, RANGES } from "@/lib/analytics-ranges";
import { daysBetween, isPeriod, periodRange, PERIODS } from "@/lib/bi/dates";
import { demoBusiness, demoReport, demoTotals, demoWeb } from "@/lib/bi/demo";
import { tasks } from "@/lib/bi/model";
import { brand } from "@/lib/brand";
import { shortCop, todayBogota } from "@/lib/format";
import { commissionTotals } from "@/server/agents";
import { analyticsReport } from "@/server/analytics";
import { loadBusiness, loadWeb, loadWebTotals } from "@/server/bi";
import { hasRole, requireUser } from "@/server/session";
import { getSiteContent } from "@/server/site-content";

export const metadata = { title: "Tablero" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser();
  const sp = await searchParams;
  const admin = hasRole(user, "admin");
  // Costos, gastos y utilidad: solo administradores.
  const views = (["resumen", "contabilidad", "clientes", "web"] as const).filter((v) => v !== "contabilidad" || admin);
  const view = views.find((v) => v === sp.ver) ?? "resumen";
  const period = isPeriod(sp.periodo) ? sp.periodo : "12m";
  // Las visitas se miran hasta por hora; las cuentas, por meses. Cada pestaña recuerda su período.
  const web = isRange(sp.rango) ? sp.rango : "30d";
  const demo = sp.ejemplo === "1";
  const url = (o: { ver?: View; periodo?: string; rango?: string; ejemplo?: boolean } = {}) => {
    const n = { ver: view, periodo: period, rango: web, ejemplo: demo, ...o };
    const q = new URLSearchParams({ ...(n.ver !== "resumen" && { ver: n.ver }), ...(n.periodo !== "12m" && { periodo: n.periodo }), ...(n.rango !== "30d" && { rango: n.rango }), ...(n.ejemplo && { ejemplo: "1" }) }).toString();
    return q ? `/admin?${q}` : "/admin";
  };
  const range = periodRange(period, todayBogota());
  const b = demo ? demoBusiness(todayBogota()) : await loadBusiness();

  let body: React.ReactNode;
  let live: number | undefined;
  if (view === "contabilidad") body = <Finance b={b} r={range} period={period} demo={demo} />;
  else if (view === "clientes") body = <Clients b={b} demo={demo} />;
  else if (view === "web") {
    const [report, w] = demo ? [demoReport(web), demoWeb()] : await Promise.all([analyticsReport(web), loadWeb(web)]);
    live = report.live;
    body = <WebView report={report} w={w} b={b} demo={demo} />;
  }
  else {
    const [visits, [inq], commissions, site] = demo
      ? [demoTotals(), [{ n: 3, oldest: null }], { por_pagar: { amount: 1_450_000 } }, null]
      : await Promise.all([
          loadWebTotals(range),
          db.select({ n: count(), oldest: min(t.inquiries.createdAt) }).from(t.inquiries).where(eq(t.inquiries.status, "nueva")),
          commissionTotals(),
          getSiteContent(),
        ]);
    const oldest = inq.oldest ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(inq.oldest) : b.today;
    const list = tasks(b, {
      inquiries: { n: Number(inq.n), days: demo ? 2 : Math.max(0, daysBetween(oldest, b.today)) },
      dueCommissions: commissions.por_pagar.amount, sampleContact: site?.contact.whatsapp === brand.whatsapp, admin, money: shortCop,
    });
    body = <Summary b={b} r={range} web={visits} tasks={list} admin={admin} demo={demo} />;
  }

  const hour = Number(new Intl.DateTimeFormat("es-CO", { hour: "numeric", hourCycle: "h23", timeZone: "America/Bogota" }).format(new Date()));
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  return (
    <>
      {sp.denegado && <p className="mb-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">No tiene permisos para esa sección.</p>}
      <PageHeader
        title={`${greet}, ${user.name.split(" ")[0]}`}
        action={
          hasRole(user, "vendedor") && (
            <div className="flex gap-2">
              <Link href="/admin/ventas/nueva" className="btn btn-ghost btn-sm"><Receipt className="h-4 w-4" /> Venta</Link>
              <Link href="/admin/bovinos/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Bovino</Link>
            </div>
          )
        }
      />
      <BiShell
        view={view}
        tabs={views.map((v) => ({ view: v, href: url({ ver: v }) }))}
        options={view === "clientes" ? [] : view === "web" ? Object.entries(RANGES).map(([key, o]) => ({ key, label: o.label, href: url({ rango: key }) })) : Object.entries(PERIODS).map(([key, o]) => ({ key, label: o.label, href: url({ periodo: key }) }))}
        option={view === "web" ? web : period}
        demo={demo}
        toggle={url({ ejemplo: !demo })}
        live={live}
      >
        {body}
      </BiShell>
    </>
  );
}
