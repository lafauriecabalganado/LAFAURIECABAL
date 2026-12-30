import {
  Beef, BookUser, CalendarDays, Dna, FlaskConical, HandCoins, Handshake, Inbox, LayoutDashboard, Receipt, ScanLine, Settings, Snowflake, Stethoscope, Users, Wallet, FileText, type LucideIcon,
} from "lucide-react";

export type Role = "admin" | "vendedor" | "lector";
export const rank: Record<Role, number> = { lector: 1, vendedor: 2, admin: 3 };
export type Badges = { agenda: number; consultas: number };
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  min: Role;
  badge?: keyof Badges;
  /** Otras palabras con las que alguien lo buscaría. */
  words?: string;
};
export type NavGroup = { id: string; label: string; items: NavItem[] };

/** El menú del CRM, por áreas de trabajo. Lo usan el menú lateral, la hoja «Más» del celular y el buscador. */
export const navGroups: NavGroup[] = [
  {
    id: "inicio", label: "Inicio",
    items: [
      { href: "/admin", label: "Tablero", icon: LayoutDashboard, min: "lector", words: "resumen contabilidad utilidad visitantes analitica graficos" },
      { href: "/admin/agenda", label: "Agenda", icon: CalendarDays, min: "lector", badge: "agenda", words: "pendientes tareas calendario hoy" },
    ],
  },
  {
    id: "comercial", label: "Comercial",
    items: [
      { href: "/admin/clientes", label: "Clientes", icon: Users, min: "lector", words: "compradores tablero etapas" },
      { href: "/admin/ventas?estado=cotizada", label: "Cotizaciones", icon: FileText, min: "lector", words: "propuestas precios" },
      { href: "/admin/ventas", label: "Ventas", icon: Receipt, min: "lector", words: "facturas pagos impuestos documentos ica" },
      { href: "/admin/consultas", label: "Consultas web", icon: Inbox, min: "lector", badge: "consultas", words: "mensajes formulario pagina" },
      { href: "/admin/directorio", label: "Directorio", icon: BookUser, min: "vendedor", words: "ganaderos prospectos" },
      { href: "/admin/comisionistas", label: "Comisionistas", icon: Handshake, min: "vendedor", words: "referidos comisiones links" },
    ],
  },
  {
    id: "ganaderia", label: "Ganadería",
    items: [
      { href: "/admin/bovinos", label: "Bovinos", icon: Beef, min: "lector", words: "animales catalogo toros vacas ejemplares" },
      { href: "/admin/sanidad", label: "Sanidad y pesajes", icon: Stethoscope, min: "lector", words: "vacunas tratamientos peso bascula examenes aftosa brucelosis" },
      { href: "/admin/razas", label: "Razas", icon: Dna, min: "lector" },
    ],
  },
  {
    id: "laboratorio", label: "Laboratorio",
    items: [
      { href: "/admin/laboratorio", label: "Trabajos", icon: FlaskConical, min: "lector", words: "laboratorio aspiracion opu pive embriones transferencia receptoras prenez congelacion" },
      { href: "/admin/banco", label: "Banco genético", icon: Snowflake, min: "lector", words: "termos nitrogeno pajillas semen embriones inventario" },
    ],
  },
  {
    id: "finanzas", label: "Finanzas",
    items: [
      { href: "/admin/ventas?ver=saldo", label: "Por cobrar", icon: HandCoins, min: "lector", words: "cartera saldos deudas" },
      { href: "/admin/gastos", label: "Gastos y costos", icon: Wallet, min: "admin", words: "egresos contabilidad" },
    ],
  },
  {
    id: "sistema", label: "Sistema",
    items: [
      { href: "/admin/dispositivos", label: "Dispositivos", icon: ScanLine, min: "lector", words: "lectores chip bascula bluetooth" },
      { href: "/admin/configuracion", label: "Configuración", icon: Settings, min: "admin", words: "equipo usuarios sitio web impuestos api claves" },
    ],
  },
];

export const visibleGroups = (role: Role) => navGroups.map((g) => ({ ...g, items: g.items.filter((i) => rank[role] >= rank[i.min]) })).filter((g) => g.items.length);

/** Cuál opción está abierta. Cotizaciones y Por cobrar son la lista de ventas con un filtro puesto. */
export function activeHref(pathname: string, params: { get: (k: string) => string | null }) {
  if (pathname === "/admin") return "/admin";
  if (pathname === "/admin/ventas") {
    if (params.get("estado") === "cotizada") return "/admin/ventas?estado=cotizada";
    if (params.get("ver") === "saldo" || params.get("ver") === "vencidas") return "/admin/ventas?ver=saldo";
  }
  return navGroups.flatMap((g) => g.items).find((i) => i.href !== "/admin" && (pathname === i.href || pathname.startsWith(`${i.href}/`)))?.href;
}

export const NAV_COOKIE = "lc_menu";
/** Preferencia del menú: si está encogido y qué áreas están cerradas. */
export function readNavPrefs(raw?: string) {
  const [mini, closed] = (raw ?? "").split("|");
  return { mini: mini === "1", closed: (closed ?? "").split(".").filter((id) => navGroups.some((g) => g.id === id)) };
}
