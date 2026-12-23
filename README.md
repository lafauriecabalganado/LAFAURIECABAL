# LAFAURIE CABAL · Genética con trayectoria

Plataforma web + PWA para la comercialización de genética bovina (ejemplares, embriones, pajillas y preñeces) con CRM comercial, API pública y analítica propia.

> **Marca:** LAFAURIE CABAL — *Genética Bovina*
> **Lema:** «Genética con trayectoria» · **Claim del inicio:** «Herencia que se mide.»
> Se cambian en un solo lugar: [`src/lib/brand.ts`](src/lib/brand.ts).

---

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # complete BETTER_AUTH_SECRET, ANALYTICS_SALT y SEED_ADMIN_PASSWORD
npm run setup                # crea tablas + administrador + razas + catálogo de ejemplo
npm run dev                  # http://localhost:3000   ·   CRM: http://localhost:3000/admin
```

Sin `DATABASE_URL`, la app usa **PostgreSQL embebido (PGlite)** en `./.data/pglite`: no necesita instalar nada.
Detenga `npm run dev` antes de ejecutar `npm run setup` o `npm run db:seed` (PGlite admite un proceso a la vez).

| Comando | Para qué |
|---|---|
| `npm run dev` | Desarrollo |
| `npm run build && npm start` | Producción |
| `npm run typecheck` / `npm run lint` | Calidad |
| `npm run db:generate` | Nueva migración tras cambiar `src/db/schema.ts` |
| `npm run db:migrate` / `npm run db:seed` | Aplicar migraciones / datos iniciales |
| `npm run db:studio` | Explorador visual de la base de datos |

## Arquitectura

| Capa | Tecnología |
|---|---|
| Framework | **Next.js 16** (App Router, Server Components, Server Actions, Proxy) · **React 19** · TypeScript estricto |
| Estilos | **Tailwind CSS 4** · sistema de diseño oscuro premium en [`globals.css`](src/app/globals.css) |
| Movimiento | **GSAP + ScrollTrigger** (efectos de scroll tipo Apple) · **Lenis** (scroll suave) · canvas propio (hélice de ADN) |
| Datos | **PostgreSQL** + **Drizzle ORM** (migraciones SQL versionadas en `drizzle/`) |
| Autenticación | **Better Auth** (sesiones en BD, cookies `httpOnly`, contraseñas con hash scrypt) |
| Validación | **Zod 4** (mensajes en español) en toda entrada: formularios, acciones y API |
| PWA | Manifest, service worker propio, íconos generados, modo sin conexión, invitación a instalar (Android e iPhone) |

```
src/
├─ app/(site)/        Web pública: inicio, catálogo, fichas, razas, contacto, legales, desarrolladores
├─ app/admin/         CRM (protegido): tablero, bovinos, clientes, ventas, consultas, razas, analítica, configuración
├─ app/api/v1/        API REST con llaves y alcances  ·  app/api/public/catalog: catálogo abierto
├─ app/api/track      Colector de analítica propia (con consentimiento)
├─ server/            services.ts (única puerta a la BD), session.ts (roles), api.ts, audit.ts
├─ db/                schema.ts (modelo de datos) y conexión PGlite/PostgreSQL
├─ lib/               marca, validación, formato, OpenAPI, cookies, cripto, límites de tasa
└─ proxy.ts           CSP con nonce por petición + protección de /admin
```

El CRM y la API usan **la misma capa de servicios**, así que las reglas de negocio (p. ej. una venta pagada marca el ejemplar como vendido o descuenta pajillas) se cumplen sin importar el canal.

## Módulos

- **Web pública:** hero con hélice de ADN animada, texto que se ilumina con el scroll, galería horizontal fija de razas con fotos, narrativa fija del método, cifras animadas, catálogo con filtros, fichas con pedigrí, barras de DEP, datos estructurados (schema.org) y formulario de interés.
- **Publicar (botón dorado central del CRM):** accesos directos para publicar ejemplares, embriones, pajillas, preñeces, razas y el aviso/portada. Todo lo que se guarda aparece al instante en la web y en la app instalada.
- **Sitio web (CRM):** edite sin programar la portada, el aviso flotante (subastas, ferias, lotes nuevos), el manifiesto, las cifras del inicio (manuales o automáticas), la banda en movimiento, el cierre, el contacto (WhatsApp, teléfono, correo, dirección, horario) y las redes sociales, con vista previa en vivo.
- **Acceso al CRM:** ícono dorado en la barra inferior de la app y cápsula en el encabezado; muestra «Sesión activa» cuando ya ingresó. Pantalla de ingreso con saludo según la hora, aviso de Bloq Mayús y compatibilidad con el llavero del celular (Face ID / huella).
- **CRM:** inventario genético (con fotos, DEP, pedigrí, registro y trazabilidad ICA/SINIGAN), clientes 360° (compras, seguimiento, autorización de datos), ventas con actualización automática de inventario, bandeja de consultas web convertibles en clientes, razas editables, analítica y configuración. Roles: **admin**, **vendedor**, **lector**. Diseño tipo app nativa en el celular (barra inferior, hoja «Más», acciones rápidas de llamar/WhatsApp).
- **API v1:** documentación en `/desarrolladores` y especificación OpenAPI 3.1 en `/api/v1/openapi.json`.
- **Analítica propia:** páginas, bovinos y razas más vistos, origen del tráfico, dispositivos, tiempo de permanencia, sesiones en la PWA e instalaciones. Sin terceros y sin datos personales.

## Seguridad implementada

- **CSP estricta con nonce** por petición (`script-src 'nonce-…' 'strict-dynamic'`), `frame-ancestors 'none'`, `object-src 'none'`.
- Cabeceras: **HSTS** (preload), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP; sin `X-Powered-By`.
- **Autenticación:** registro público cerrado; contraseñas ≥12 caracteres; sesiones de 8 h; **anti fuerza bruta** (5 intentos / 5 min); usuarios desactivados pierden sus sesiones al instante.
- **Autorización por rol** verificada en el servidor en cada página y cada Server Action (el proxy solo hace la redirección rápida).
- **API:** llaves aleatorias de 256 bits guardadas como **hash SHA-256** (se muestran una sola vez), alcances de **mínimo privilegio**, vencimiento y revocación, **300 req/min por llave**, errores RFC 9457, CORS cerrado por defecto (`API_CORS_ORIGINS`).
- **Validación Zod** de toda entrada; consultas parametrizadas (Drizzle); límite de tamaño de cuerpo.
- **Subida de fotos:** verificación del tipo real por bytes mágicos, 8 MB máx., nombres aleatorios, servidas con `nosniff` y CSP propia.
- **Formulario público:** límite por IP, campo trampa anti-bots y consentimiento obligatorio.
- **Auditoría** de cada creación, edición, eliminación, venta, conversión y uso de la API (quién, qué, cuándo; IP anonimizada con HMAC).
- **Privacidad (Ley 1581 de 2012):** banner de cookies con opción granular; la analítica solo se registra con consentimiento; política de tratamiento de datos y de cookies incluidas (plantillas a revisar por un abogado).

### Comisionistas y links de referido (CRM › Comisionistas)

Personas externas que venden el ganado con su propio link y ganan una comisión por cada venta.

1. **Crear el comisionista** (solo administradores): nombre, documento, celular, % de comisión (3 % por defecto) y cómo se le paga. Se genera su link `https://<dominio>/r/<código>`.
2. **Compartir**: desde su ficha se copia el link, se envía por WhatsApp con un mensaje listo, se comparte desde el celular o se descarga el **QR** (para ferias y tarjetas). El link puede llevar a todo el sitio o directo a un ejemplar (`/r/<código>?a=<ficha>`).
3. **Atribución automática**: quien entra por el link queda marcado durante **60 días** con una cookie propia (`lfc_ref`, solo el código; si entra luego por el link de otro comisionista, gana el último). Cada visita se cuenta (sin datos personales, sin repetir al mismo visitante en 30 min y sin contar robots ni la vista previa de WhatsApp). Si la persona escribe por el formulario, la consulta queda a nombre del comisionista; al pasarla a cliente, el cliente también.
4. **Comisión automática**: al registrar una venta de ese cliente, el comisionista y su % se proponen solos (se pueden cambiar o quitar). La comisión pasa por estos estados según la venta:
   - **Proyectada**: venta cotizada o reservada.
   - **Por pagar**: venta pagada o entregada.
   - **Pagada**: el administrador la marca con la referencia de la transferencia (se puede deshacer).
   - **Anulada**: la venta se canceló.
   Una comisión pagada queda congelada aunque luego cambie la venta. Todo queda en el registro de auditoría.
5. **Panel del comisionista**: desde su ficha se genera un link privado (`/comisionista/<token>`) para enviarle por WhatsApp. Ahí ve sus visitas, consultas, ventas, lo que tiene por cobrar y lo cobrado, y genera sus propios links y QR. No necesita usuario: el token es aleatorio, se guarda cifrado (SHA-256), solo se muestra al generarlo y se puede desactivar o cambiar. Los nombres de los clientes aparecen abreviados.
6. **API**: `GET /api/v1/agents` (alcance `agents:read`) y `GET /api/v1/commissions?status=por_pagar` (alcance `commissions:read`).

### Fotos y videos de los bovinos

En la ficha de cada bovino (CRM › Bovinos) la sección **Fotos y videos** permite arrastrar y soltar, elegir varios archivos a la vez, pegar con ⌘V/Ctrl+V o, en el celular, tomar una foto o grabar un video con la cámara.

- Fotos: JPG, PNG, WebP o AVIF, hasta 15 MB, máximo 12. La primera es la portada («Hacer portada» cambia el orden).
- Videos: MP4, MOV o WebM, hasta 300 MB, máximo 6. Se muestran en la ficha pública del catálogo con reproductor a pantalla completa, y la tarjeta del catálogo lleva la etiqueta «Video».
- La subida va por `POST /api/admin/upload`: se escribe a disco a medida que llega, exige sesión con rol vendedor o superior y mismo origen, y reconoce el formato por su firma binaria (no por la extensión).
- `/uploads/<archivo>` sirve los videos por rangos (HTTP 206), necesario para adelantar y para Safari/iPhone. El service worker no guarda videos en caché.
- En producción, guarde los archivos en un almacenamiento de objetos (S3, Cloudflare R2) con CDN; si hay un proxy delante (Nginx), suba su límite de tamaño de petición (`client_max_body_size 300m`).

## Lectores y dispositivos (CRM › Dispositivos)

Vinculación de lectores de chips, códigos, básculas y NFC directamente desde el navegador, sin instalar programas.

| Conexión | Tecnología web | Dónde funciona |
|---|---|---|
| Bluetooth LE | Web Bluetooth (GATT; Nordic UART por defecto) | Chrome/Edge en computador y Android |
| Bluetooth clásico (SPP) | Web Serial sobre RFCOMM (Chrome 117+) | Chrome/Edge en computador; emparejar antes en el sistema |
| Cable USB / RS-232 | Web Serial | Chrome/Edge en computador y Android |
| Modo teclado (HID) | Ráfagas de teclas + Enter | Todos, incluido iPhone/iPad |
| Cámara | BarcodeDetector nativo o zxing-wasm local (`public/vendor/zxing_reader.wasm`) | Todos |
| NFC | Web NFC | Android con Chrome |
| Red / API | `POST /api/v1/readings` (permiso `readings:write`) | Antenas de manga, lectores fijos, pasarelas |

- **Perfiles incluidos:** Allflex/Datamars RS420 y LPR, Gallagher HR5, Tru-Test XRS2, Agrident APR250/AWR300, Shearwell SDL440S, antenas de panel, indicadores de báscula y pistolas de códigos (`src/lib/devices/profiles.ts`).
- **Chips ISO 11784/11785:** 15 dígitos (país + número; Colombia = 170, fabricantes = 900–998). El intérprete (`src/lib/devices/parse.ts`) acepta los formatos de las distintas marcas (`982 000123456789`, `LA 982…`, `R982…`, `170_…`).
- **Cada lectura** se busca por chip, ICA/SINIGAN, registro o QR de la ficha. Aparece un aviso con el bovino o con la opción de registrarlo, y queda en la tabla `device_readings`.
- **En las fichas,** el botón de radar deja el campo esperando la siguiente lectura. El peso puede tomarse de la báscula.
- **Reconexión:** los puertos y dispositivos Bluetooth ya autorizados se reconectan solos al abrir el CRM en el mismo navegador.
- **Seguridad:** `Permissions-Policy` permite cámara, Bluetooth, serie, USB y HID solo al propio sitio. La CSP agrega `'wasm-unsafe-eval'`, que solo permite compilar WebAssembly.

> Aviso: si la carpeta del proyecto está en *Documentos* con iCloud activado, macOS crea copias «archivo 2» que corrompen `.next` y la base de datos local. Mueva el proyecto fuera de iCloud, por ejemplo a `~/Developer`.

## Producción: Vercel + Supabase

1. **Variables en Vercel** (Settings › Environment Variables, entorno *Production*):

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | Supabase › Connect › pooler, con la contraseña de la base de datos. La app usa el modo *session* (5432) aunque se pegue el 6543, porque postgres.js envía consultas en paralelo por conexión y el modo *transaction* las cuelga |
   | `SUPABASE_URL` | `https://<proyecto>.supabase.co` |
   | `SUPABASE_SECRET_KEY` | Supabase › Project Settings › API Keys › *Secret key* (solo servidor) |
   | `BETTER_AUTH_SECRET` | ≥ 32 caracteres aleatorios (`openssl rand -base64 48`) |
   | `ANALYTICS_SALT` | `openssl rand -hex 32` |
   | `NEXT_PUBLIC_SITE_URL`, `BETTER_AUTH_URL` | el dominio https, p. ej. `https://lafauriecabal.vercel.app` |
   | `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | administrador inicial (contraseña ≥ 12 caracteres) |

2. **Cada despliegue** ejecuta `npm run vercel-build`: aplica las migraciones, siembra lo que falte (administrador, razas, catálogo de ejemplo si está vacío; nunca sobrescribe) y compila.
3. **Fotos y videos** van a Supabase Storage (bucket público `media`, creado solo la primera vez). El navegador sube directo a Supabase con una URL firmada de un solo uso; el servidor confirma leyendo la firma binaria real y borra lo que no coincida. Plan gratuito de Supabase: 50 MB por archivo (`SUPABASE_MAX_FILE_MB`).
4. En producción el CRM **siempre pide usuario y contraseña** (`CRM_ACCESO_LIBRE` se ignora).
5. **Límites de tasa** con varias instancias: cambie el almacén en memoria de `src/lib/rate-limit.ts` por Redis (Upstash).
6. Siguiente nivel sugerido: doble factor (TOTP) para administradores, copias de seguridad automáticas, monitoreo de errores (Sentry) y WAF.

## Fotografías

Las fotos de razas en `public/images/razas/` son **imágenes de referencia de Wikimedia Commons** con licencias libres (CC0, dominio público, CC BY, CC BY-SA). El crédito se muestra en cada ficha de raza, como exigen las licencias ([`src/lib/photo-credits.ts`](src/lib/photo-credits.ts)). Blanco Orejinegro (BON) no tiene foto libre disponible: súbala desde **CRM → Razas**. Reemplace todas por fotografías propias cuando las tenga.

Los bovinos de ejemplo y las cifras del inicio son ilustrativos: edítelos desde el CRM y en `src/app/(site)/page.tsx`.
