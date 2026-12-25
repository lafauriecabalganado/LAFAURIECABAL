import { Legal } from "@/components/site/legal";
import { brand } from "@/lib/brand";
import { getSiteContent } from "@/server/site-content";

export const metadata = { title: "Política de tratamiento de datos personales" };

export default async function Privacidad() {
  const { contact } = await getSiteContent();
  return (
    <Legal title="Tratamiento de datos personales" updated="diciembre de 2026">
      <p className="rounded-2xl border border-warn/30 bg-warn/5 p-4 text-sm text-warn">
        Plantilla base. Antes de publicar, debe revisarla un abogado y completarse con la razón social, NIT y domicilio del
        responsable.
      </p>
      <p>
        En cumplimiento de la Ley Estatutaria 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015),
        <strong> {brand.name}</strong> (en adelante, el Responsable) informa la política aplicable al tratamiento de los datos
        personales que recolecta a través de este sitio, su aplicación y sus canales comerciales.
      </p>
      <h2>1. Responsable</h2>
      <p>Razón social: [completar] · NIT: [completar] · Domicilio: [completar] · Correo: {contact.email} · Teléfono: {contact.phone}.</p>
      <h2>2. Datos que recolectamos</h2>
      <ul>
        <li>Identificación y contacto: nombre, documento, correo, teléfono, país, ciudad, finca o empresa.</li>
        <li>Información comercial: intereses genéticos, datos de los animales que nos ofrezca, cotizaciones, compras e interacciones.</li>
        <li>Navegación (solo con su consentimiento): páginas y fichas visitadas mediante identificadores anónimos.</li>
      </ul>
      <h2>3. Finalidades</h2>
      <ul>
        <li>Atender solicitudes, cotizaciones y ventas de genética bovina.</li>
        <li>Gestionar la relación comercial, facturación, entrega y servicio posventa.</li>
        <li>Enviar información comercial sobre ejemplares, subastas y eventos, si usted lo autoriza.</li>
        <li>Mejorar el sitio con estadísticas agregadas de uso.</li>
        <li>Cumplir obligaciones legales, sanitarias (ICA) y de trazabilidad.</li>
      </ul>
      <h2>4. Derechos del titular</h2>
      <p>
        Usted puede conocer, actualizar, rectificar y suprimir sus datos, revocar la autorización, solicitar prueba de ella,
        ser informado del uso dado a sus datos y presentar quejas ante la Superintendencia de Industria y Comercio.
      </p>
      <h2>5. Procedimiento</h2>
      <p>
        Escriba a {contact.email}. Las consultas se atienden en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles,
        según los artículos 14 y 15 de la Ley 1581 de 2012.
      </p>
      <h2>6. Seguridad</h2>
      <p>
        Aplicamos cifrado en tránsito (HTTPS/HSTS), control de acceso por roles, contraseñas con hash robusto, registro de
        auditoría, minimización de datos y anonimización de direcciones IP.
      </p>
      <h2>7. Vigencia</h2>
      <p>Esta política rige desde su publicación. Los datos se conservarán mientras exista la relación comercial y los plazos legales aplicables.</p>
    </Legal>
  );
}
