import { DevicesView } from "@/components/devices/devices-view";
import { hasRole, requireUser } from "@/server/session";
import { listReadings } from "@/server/services";

export const metadata = { title: "Dispositivos" };

export default async function Devices() {
  const user = await requireUser();
  const readings = await listReadings(30);
  return <DevicesView readings={readings} canManage={hasRole(user, "vendedor")} canDelete={hasRole(user, "admin")} />;
}
