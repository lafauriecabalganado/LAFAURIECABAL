import { FlaskConical, Home, LayoutGrid, MessageCircle } from "lucide-react";

/** Menú del encabezado (computador). */
export const headerItems = [
  { href: "/catalogo", label: "Catálogo" },
  { href: "/donadoras", label: "Donadoras" },
  { href: "/razas", label: "Razas" },
  { href: "/servicios", label: "Servicios" },
  { href: "/contacto", label: "Contacto" },
] as const;

/** Pestañas inferiores (celular). */
export const navItems = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/catalogo", label: "Catálogo", icon: LayoutGrid },
  { href: "/servicios", label: "Servicios", icon: FlaskConical },
  { href: "/contacto", label: "Contacto", icon: MessageCircle },
] as const;
