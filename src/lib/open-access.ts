/**
 * Acceso libre al CRM (sin usuario ni contraseña) — SOLO para desarrollo.
 * Se activa con CRM_ACCESO_LIBRE=true en .env.local y se ignora siempre en producción.
 */
export const openAccess =
  process.env.CRM_ACCESO_LIBRE === "true" && process.env.NODE_ENV !== "production";
