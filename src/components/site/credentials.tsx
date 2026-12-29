import { BadgeCheck, FlaskConical, Globe2, Warehouse } from "lucide-react";

/** Respaldo de la empresa. El número ICA se escribe en CRM → Configuración → Sitio web. */
export function Credentials({ ica }: { ica: string }) {
  const items = [
    { icon: Warehouse, title: "Central de donadoras", text: "Alojamiento y manejo especializado" },
    { icon: FlaskConical, title: "Laboratorio propio", text: "Aspiración, embriones y congelación" },
    { icon: Globe2, title: "Exportación", text: "Acompañamiento hasta el destino" },
    { icon: BadgeCheck, title: "Certificación ICA", text: ica ? `Registro ${ica}` : "Instituto Colombiano Agropecuario" },
  ];
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-[2rem] border border-line bg-line lg:grid-cols-4">
      {items.map((i) => (
        <li key={i.title} className="bg-ink p-5 md:p-8">
          <i.icon className="h-7 w-7 text-gold" strokeWidth={1.4} />
          <p className="mt-4 font-medium">{i.title}</p>
          <p className="mt-1 text-sm text-mist">{i.text}</p>
        </li>
      ))}
    </ul>
  );
}
