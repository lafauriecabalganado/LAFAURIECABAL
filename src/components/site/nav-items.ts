import { Dna, Home, LayoutGrid, MessageCircle } from "lucide-react";

export const navItems = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/catalogo", label: "Catálogo", icon: LayoutGrid },
  { href: "/razas", label: "Razas", icon: Dna },
  { href: "/contacto", label: "Contacto", icon: MessageCircle },
] as const;
