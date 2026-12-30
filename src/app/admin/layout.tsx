import { cookies } from "next/headers";
import { asc, count, eq } from "drizzle-orm";
import { AdminShell } from "@/components/admin/nav";
import { NAV_COOKIE, readNavPrefs } from "@/components/admin/nav-items";
import { DeviceHubProvider, type HubDevice } from "@/components/devices/hub";
import { openAccess } from "@/lib/open-access";
import { db, t } from "@/db";
import { agendaDue } from "@/server/agenda";
import { requireUser } from "@/server/session";

export const metadata = { title: { default: "CRM", template: "%s · CRM" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  const [jar, [{ n }], agenda, devices] = await Promise.all([
    cookies(),
    db.select({ n: count() }).from(t.inquiries).where(eq(t.inquiries.status, "nueva")),
    // El número del menú no puede tumbar todo el CRM si algo falla.
    agendaDue().catch((e) => { console.error("[agenda]", e); return 0; }),
    db
      .select({ id: t.devices.id, name: t.devices.name, kind: t.devices.kind, transport: t.devices.transport, profile: t.devices.profile, config: t.devices.config })
      .from(t.devices)
      .where(eq(t.devices.active, true))
      .orderBy(asc(t.devices.createdAt)),
  ]);
  return (
    <DeviceHubProvider devices={devices as HubDevice[]}>
      <AdminShell user={user} badges={{ agenda, consultas: Number(n) }} openAccess={openAccess} prefs={readNavPrefs(jar.get(NAV_COOKIE)?.value)}>{children}</AdminShell>
    </DeviceHubProvider>
  );
}
