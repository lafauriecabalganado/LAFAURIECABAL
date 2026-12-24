/**
 * Fotos de ambiente del sitio público.
 * Las de `/images/finca/` son propias. Las demás son de referencia (Wikimedia Commons): sus licencias
 * exigen atribución y se publica en /creditos. Al reemplazarlas por propias, quite su `credit`.
 */
export type PhotoCredit = { author: string; license: string; licenseUrl: string | null; source: string };
export type SitePhoto = { src: string; alt: string; credit?: PhotoCredit };

export const sitePhotos = {
  hero: { src: "/images/finca/camino.jpg", alt: "Lote de novillas Brahman blancas y rojas caminando hacia la cámara" },
  manifiesto: { src: "/images/finca/pasto-alto.jpg", alt: "Hato blanco entre pasto alto" },
  ejemplares: { src: "/images/finca/lote-brahman.jpg", alt: "Brahman blanco y Brahman rojo mirando a la cámara" },
  preneces: { src: "/images/finca/cria.jpg", alt: "Vaca roja con su cría en el potrero" },
  seleccion: { src: "/images/finca/seleccion.jpg", alt: "Ganadero con sombrero vueltiao frente a un lote de hembras blancas" },
  registro: { src: "/images/finca/marcas.jpg", alt: "Ejemplares Gyr con su número de identificación" },
  entrega: { src: "/images/finca/asesoria.jpg", alt: "Ganadero mostrando un cultivo de pasto alto" },
  franja: { src: "/images/finca/arbol.jpg", alt: "Hato blanco a la sombra de un árbol grande" },
  cierre: { src: "/images/finca/pradera.jpg", alt: "Ganado blanco pastando en una pradera verde" },
  catalogo: { src: "/images/finca/hato-blanco.jpg", alt: "Hato blanco junto a un bosque de eucaliptos" },
  razas: { src: "/images/finca/potrero.jpg", alt: "Ejemplares Gyr y Brahman en el potrero" },
  contacto: { src: "/images/finca/sombra.jpg", alt: "Vacas y terneros a la sombra de un árbol" },
  legal: { src: "/images/finca/pastizal.jpg", alt: "Pastizal con árboles al fondo" },
  silvopastoril: { src: "/images/finca/silvopastoril.jpg", alt: "Ganadero revisando una leucaena en el potrero" },
  embriones: { src: "/images/sitio/embriones.jpg", alt: "Embriones bovinos vistos al microscopio", credit: {"author": "Aspron", "license": "Public domain", "licenseUrl": null, "source": "https://commons.wikimedia.org/wiki/File:EMBRIONES_BOVINOS.jpg"} },
  pajillas: { src: "/images/sitio/pajillas.jpg", alt: "Tanque de nitrógeno líquido para conservar pajillas de semen", credit: {"author": "Ufficio Comunicazione, Azienda Ospedaliera SS. Antonio e Biagio e Cesare Arrigo,", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Antonio_e_Biagio_e_Cesare_Arrigo_Cryopreservation_Stem.jpg"} },
  evaluacion: { src: "/images/sitio/evaluacion.jpg", alt: "Análisis genético en laboratorio con micropipeta", credit: {"author": "Maggie Bartlett, NHGRI", "license": "Public domain", "licenseUrl": null, "source": "https://commons.wikimedia.org/wiki/File:NHGRI_researcher_uses_a_pipette_to_remove_DNA_from_a_micro_test_tube.jpg"} },
  reproduccion: { src: "/images/sitio/reproduccion.jpg", alt: "Veterinario examinando una novilla", credit: {"author": "USDAgov", "license": "Public domain", "licenseUrl": null, "source": "https://commons.wikimedia.org/wiki/File:20171006-OSEC-PJK-1729_TONED.jpg"} },
} satisfies Record<string, SitePhoto>;

export type SitePhotoKey = keyof typeof sitePhotos;
