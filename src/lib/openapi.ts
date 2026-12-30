import { siteUrl } from "@/lib/brand";
import { clientStageKeys } from "./client-stages";
import { API_SCOPES } from "@/lib/validation";

const ref = (n: string) => ({ $ref: `#/components/schemas/${n}` });
const list = (n: string) => ({
  type: "object",
  properties: { data: { type: "array", items: ref(n) }, meta: ref("Meta") },
});
const one = (n: string) => ({ type: "object", properties: { data: ref(n) } });
const json = (schema: object) => ({ "application/json": { schema } });
const errors = {
  "401": { description: "No autenticado", content: { "application/problem+json": { schema: ref("Problem") } } },
  "403": { description: "Permiso insuficiente", content: { "application/problem+json": { schema: ref("Problem") } } },
  "422": { description: "Datos inválidos", content: { "application/problem+json": { schema: ref("Problem") } } },
  "429": { description: "Límite de tasa excedido" },
};
const secured = (scope: string) => ({ security: [{ bearer: [scope] }] });
const page = [
  { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
];
const idParam = [{ name: "id", in: "path", required: true, schema: { type: "string" } }];

export function openapiSpec() {
  return {
    openapi: "3.1.0",
    info: {
      title: "LAFAURIE CABAL · API de Genética Bovina",
      version: "1.0.0",
      description:
        "API REST para consultar y publicar inventario genético (ejemplares, embriones, pajillas, preñeces), clientes del CRM, ventas y analítica. Autenticación con llave Bearer y permisos por alcance. Límite: 300 solicitudes/min por llave. Errores en formato RFC 9457.",
    },
    servers: [{ url: `${siteUrl}/api` }],
    tags: [
      { name: "Catálogo público" },
      { name: "Razas" },
      { name: "Bovinos" },
      { name: "Clientes" },
      { name: "Ventas" },
      { name: "Consultas" },
      { name: "Analítica" },
    ],
    paths: {
      "/public/catalog": {
        get: {
          tags: ["Catálogo público"],
          summary: "Catálogo publicado (sin llave, 60 req/min por IP)",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "breed", in: "query", schema: { type: "string" }, description: "slug de la raza" },
            { name: "sex", in: "query", schema: { enum: ["macho", "hembra"] } },
            { name: "productType", in: "query", schema: { enum: ["ejemplar", "embrion", "pajilla", "prenez"] } },
            ...page,
          ],
          responses: { "200": { description: "OK", content: json(list("Animal")) } },
        },
      },
      "/v1/breeds": {
        get: { tags: ["Razas"], summary: "Listar razas", ...secured("breeds:read"), responses: { "200": { description: "OK", content: json(list("Breed")) }, ...errors } },
      },
      "/v1/animals": {
        get: {
          tags: ["Bovinos"], summary: "Listar bovinos y productos genéticos", ...secured("animals:read"),
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "breed", in: "query", schema: { type: "string" } },
            { name: "status", in: "query", schema: { enum: ["disponible", "reservado", "vendido", "no_disponible"] } },
            ...page,
          ],
          responses: { "200": { description: "OK", content: json(list("Animal")) }, ...errors },
        },
        post: {
          tags: ["Bovinos"], summary: "Publicar un bovino / producto", ...secured("animals:write"),
          requestBody: { required: true, content: json(ref("AnimalInput")) },
          responses: { "201": { description: "Creado", content: json(one("Animal")) }, ...errors },
        },
      },
      "/v1/animals/{id}": {
        parameters: idParam,
        get: { tags: ["Bovinos"], summary: "Obtener por id o slug", ...secured("animals:read"), responses: { "200": { description: "OK", content: json(one("Animal")) }, "404": { description: "No encontrado" }, ...errors } },
        patch: { tags: ["Bovinos"], summary: "Actualizar parcialmente", ...secured("animals:write"), requestBody: { content: json(ref("AnimalInput")) }, responses: { "200": { description: "OK", content: json(one("Animal")) }, ...errors } },
        delete: { tags: ["Bovinos"], summary: "Eliminar (o archivar si tiene ventas)", ...secured("animals:write"), responses: { "200": { description: "OK" }, ...errors } },
      },
      "/v1/clients": {
        get: { tags: ["Clientes"], summary: "Listar clientes", ...secured("clients:read"), parameters: [{ name: "q", in: "query", schema: { type: "string" } }, ...page], responses: { "200": { description: "OK", content: json(list("Client")) }, ...errors } },
        post: { tags: ["Clientes"], summary: "Crear cliente", ...secured("clients:write"), requestBody: { required: true, content: json(ref("ClientInput")) }, responses: { "201": { description: "Creado", content: json(one("Client")) }, ...errors } },
      },
      "/v1/clients/{id}": {
        parameters: idParam,
        get: { tags: ["Clientes"], summary: "Detalle con compras e interacciones", ...secured("clients:read"), responses: { "200": { description: "OK", content: json(one("Client")) }, ...errors } },
        patch: { tags: ["Clientes"], summary: "Actualizar cliente", ...secured("clients:write"), requestBody: { content: json(ref("ClientInput")) }, responses: { "200": { description: "OK" }, ...errors } },
      },
      "/v1/sales": {
        get: { tags: ["Ventas"], summary: "Listar ventas", ...secured("sales:read"), parameters: page, responses: { "200": { description: "OK" }, ...errors } },
        post: { tags: ["Ventas"], summary: "Registrar venta (actualiza inventario)", ...secured("sales:write"), requestBody: { required: true, content: json(ref("SaleInput")) }, responses: { "201": { description: "Creada" }, ...errors } },
      },
      "/v1/readings": {
        get: { tags: ["Lectores"], summary: "Últimas lecturas de chips, códigos y pesos", ...secured("readings:read"), responses: { "200": { description: "OK" }, ...errors } },
        post: {
          tags: ["Lectores"],
          summary: "Enviar una lectura desde un lector fijo, antena de manga o pasarela",
          description: "Acepta el texto crudo del lector (p. ej. \"982 000123456789\"). Devuelve el bovino identificado, si existe.",
          ...secured("readings:write"),
          requestBody: { required: true, content: json({ type: "object", required: ["value"], properties: { value: { type: "string" }, kind: { enum: ["eid", "barcode", "weight", "text"] }, deviceId: { type: "string", format: "uuid" } } }) },
          responses: { "201": { description: "Registrada" }, ...errors },
        },
      },
      "/v1/agents": {
        get: { tags: ["Comisionistas"], summary: "Comisionistas con visitas, consultas, ventas y comisiones", ...secured("agents:read"), responses: { "200": { description: "OK" }, ...errors } },
      },
      "/v1/commissions": {
        get: {
          tags: ["Comisionistas"],
          summary: "Comisiones por venta referida",
          ...secured("commissions:read"),
          parameters: [
            { name: "status", in: "query", schema: { enum: ["proyectada", "por_pagar", "pagada", "anulada"] } },
            { name: "agentId", in: "query", schema: { type: "string", format: "uuid" } },
          ],
          responses: { "200": { description: "OK" }, ...errors },
        },
      },
      "/v1/inquiries": {
        get: { tags: ["Consultas"], summary: "Solicitudes recibidas desde la web", ...secured("inquiries:read"), responses: { "200": { description: "OK" }, ...errors } },
      },
      "/v1/analytics": {
        get: { tags: ["Analítica"], summary: "Resumen de visitas: páginas, bovinos y razas más vistos", ...secured("analytics:read"), parameters: [{ name: "days", in: "query", schema: { type: "integer", default: 30 } }], responses: { "200": { description: "OK" }, ...errors } },
      },
    },
    components: {
      securitySchemes: {
        bearer: { type: "http", scheme: "bearer", bearerFormat: "lfc_…", description: `Alcances: ${API_SCOPES.join(", ")}` },
      },
      schemas: {
        Problem: { type: "object", properties: { type: { type: "string" }, title: { type: "string" }, status: { type: "integer" }, detail: { type: "string" }, errors: { type: "object" } } },
        Meta: { type: "object", properties: { total: { type: "integer" }, page: { type: "integer" }, limit: { type: "integer" }, pages: { type: "integer" } } },
        Breed: { type: "object", properties: { id: { type: "string", format: "uuid" }, slug: { type: "string" }, name: { type: "string" }, aptitude: { enum: ["carne", "leche", "doble_proposito"] }, origin: { type: "string" }, summary: { type: "string" }, available: { type: "integer" } } },
        Dep: { type: "object", description: "Diferencias Esperadas de Progenie", properties: { pesoNacer: { type: "number" }, pesoDestete: { type: "number" }, peso18m: { type: "number" }, circunferenciaEscrotal: { type: "number" }, leche: { type: "number" }, areaOjoLomo: { type: "number" }, precision: { type: "number" } } },
        Registry: {
          type: "object",
          description: "Datos del certificado de registro genealógico (Asocebú). Al actualizar se reemplaza completo.",
          properties: {
            code: { type: "string" }, animalType: { type: "string", examples: ["PU"] }, number: { type: "string", examples: ["723/14"] }, numberPlace: { type: "string" }, registeredOn: { type: "string", format: "date" },
            breeder: { type: "string" }, owner: { type: "string" }, brandImage: { type: "string" }, brandPlace: { type: "string" },
            dairyControl: { type: "boolean" }, genotyped: { type: "boolean" }, filiated: { type: "boolean" }, a2a2: { type: "boolean" }, genomic: { type: "boolean" }, offspring: { type: "string" },
            genotypeLab: { type: "string" }, genotypedOn: { type: "string", format: "date" }, genomicLab: { type: "string" }, genomicOn: { type: "string", format: "date" },
            sireNumber: { type: "string" }, damNumber: { type: "string" },
            ancestors: { type: "object", description: "Claves por ruta: p = padre, m = madre (pp, pm, mp, mm, ppp, ppm…)", additionalProperties: { type: "object", properties: { name: { type: "string" }, number: { type: "string" }, registration: { type: "string" } } } },
            evaluation: { type: "object", description: "pta305, ptap, ptag, nacimiento, m4, m7, m12, m18 → numero, haciendas, diferencia, exactitud", additionalProperties: { type: "object" } }, igt: { type: "string" },
            shows: { type: "array", items: { type: "object", properties: { date: { type: "string", format: "date" }, name: { type: "string" }, city: { type: "string" }, competition: { type: "string" }, place: { type: "string" } } } },
          },
        },
        Animal: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" }, slug: { type: "string" }, url: { type: "string" }, name: { type: "string" }, registration: { type: ["string", "null"] },
            breed: { type: "object", properties: { name: { type: "string" }, slug: { type: "string" } } },
            sex: { enum: ["macho", "hembra"] }, category: { type: "string" }, productType: { enum: ["ejemplar", "embrion", "pajilla", "prenez"] },
            status: { enum: ["disponible", "reservado", "vendido", "no_disponible"] }, birthDate: { type: ["string", "null"], format: "date" },
            weightKg: { type: ["number", "null"] }, pedigree: { type: "object" }, registry: ref("Registry"), dep: ref("Dep"), priceCop: { type: ["integer", "null"] }, units: { type: ["integer", "null"] },
            photos: { type: "array", items: { type: "string" } }, videos: { type: "array", items: { type: "string" } },
          },
        },
        AnimalInput: {
          type: "object",
          required: ["name", "breedId", "sex", "category"],
          properties: {
            name: { type: "string" }, registration: { type: "string" }, traceId: { type: "string" }, eid: { type: "string", pattern: "^\\d{15}$", description: "Chip ISO 11784 (15 dígitos)" }, breedId: { type: "string", format: "uuid" },
            sex: { enum: ["macho", "hembra"] }, category: { enum: ["toro", "vaca", "novilla", "novillo", "ternero", "ternera", "donadora"] },
            productType: { enum: ["ejemplar", "embrion", "pajilla", "prenez"] }, status: { enum: ["disponible", "reservado", "vendido", "no_disponible"] },
            birthDate: { type: "string", format: "date" }, weightKg: { type: "number" }, sireName: { type: "string" }, damName: { type: "string" },
            asocebu: ref("Registry"), dep: ref("Dep"), priceCop: { type: "integer" }, units: { type: "integer" }, location: { type: "string" }, description: { type: "string" },
            photos: { type: "array", items: { type: "string", format: "uri" } }, videos: { type: "array", items: { type: "string", format: "uri" }, maxItems: 6 }, published: { type: "boolean" }, featured: { type: "boolean" },
          },
        },
        Client: { type: "object", properties: { id: { type: "string", format: "uuid" }, fullName: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, status: { type: "string" }, purchases: { type: "integer" }, totalSpent: { type: "integer" } } },
        ClientInput: {
          type: "object", required: ["fullName"],
          properties: { type: { enum: ["persona", "empresa"] }, fullName: { type: "string" }, docType: { enum: ["CC", "NIT", "CE", "PAS", "OTRO"] }, docNumber: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, city: { type: "string" }, department: { type: "string" }, farmName: { type: "string" }, status: { enum: [...clientStageKeys] }, source: { enum: ["web", "feria", "subasta", "referido", "redes", "otro"] }, dataConsent: { type: "boolean" } },
        },
        SaleInput: {
          type: "object", required: ["clientId"], description: "Envíe `items`, o `animalId` y `priceCop` si es un solo producto.",
          properties: {
            clientId: { type: "string", format: "uuid" },
            items: { type: "array", items: { type: "object", required: ["animalId", "priceCop"], properties: { animalId: { type: "string", format: "uuid" }, quantity: { type: "integer" }, priceCop: { type: "integer", description: "Precio unitario sin IVA" }, ivaKind: { enum: ["exento", "excluido", "gravado"], description: "Si se omite, el que corresponde al producto" }, ivaBps: { type: "integer", description: "1900 = 19 %" } } } },
            animalId: { type: "string", format: "uuid" }, quantity: { type: "integer" }, priceCop: { type: "integer" }, discountCop: { type: "integer" }, freightCop: { type: "integer" }, validUntil: { type: "string", format: "date" }, dueDate: { type: "string", format: "date" },
            status: { enum: ["cotizada", "reservada", "pagada", "entregada", "cancelada"] }, agentId: { type: ["string", "null"], format: "uuid", description: "Comisionista. Si se omite, se usa el que trajo al cliente." }, commissionPct: { type: "number", description: "% de comisión de esta venta (por defecto, el del comisionista)" }, saleDate: { type: "string", format: "date" }, paymentMethod: { type: "string" } },
        },
      },
    },
  };
}
