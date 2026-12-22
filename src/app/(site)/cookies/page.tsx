import { Legal } from "@/components/site/legal";
import { CookieSettingsButton } from "@/components/site/cookie-consent";

export const metadata = { title: "Política de cookies" };

const rows = [
  ["lfc.session_token", "Necesaria", "Sesión del CRM (solo personal autorizado).", "8 horas"],
  ["lfc_consent", "Necesaria", "Guarda sus preferencias de cookies.", "6 meses"],
  ["lfc_ref", "Necesaria", "Si llegó por el link de un asesor comercial, guarda solo el código de ese asesor para reconocerle su comisión. No contiene datos suyos.", "60 días"],
  ["lfc_vid", "Analítica", "Identificador aleatorio de visitante (no personal).", "13 meses"],
  ["lfc_sid", "Analítica", "Agrupa las páginas vistas en una visita.", "30 minutos"],
];

export default function Cookies() {
  return (
    <Legal title="Política de cookies" updated="diciembre de 2026">
      <p>
        Usamos cookies propias. No usamos cookies de terceros con fines publicitarios sin su autorización. Las cookies analíticas
        solo se activan si usted las acepta y nos permiten saber qué ejemplares, razas y páginas interesan más, de forma agregada.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="table">
          <thead><tr><th>Cookie</th><th>Tipo</th><th>Finalidad</th><th>Duración</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i === 0 ? "font-mono text-xs text-ivory" : ""}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Puede cambiar su decisión en cualquier momento:</p>
      <p className="text-gold"><CookieSettingsButton /></p>
    </Legal>
  );
}
