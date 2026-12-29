import { redirect } from "next/navigation";

/** Ahora vive dentro de Configuración; se conserva la dirección anterior. */
export default function Sitio() {
  redirect("/admin/configuracion?ver=sitio");
}
