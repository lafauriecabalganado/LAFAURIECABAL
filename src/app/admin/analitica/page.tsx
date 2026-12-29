import { redirect } from "next/navigation";
import { isRange } from "@/lib/analytics-ranges";

/** La analítica vive ahora en el Tablero, pestaña Visitantes. Se conserva la dirección para los enlaces guardados. */
export default async function Analitica({ searchParams }: PageProps<"/admin/analitica">) {
  const { rango } = await searchParams;
  redirect(isRange(rango) && rango !== "30d" ? `/admin?ver=web&rango=${rango}` : "/admin?ver=web");
}
