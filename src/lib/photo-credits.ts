import type { PhotoCredit } from "@/lib/site-photos";

/**
 * Créditos de las fotografías de referencia de razas (Wikimedia Commons).
 * Las licencias CC BY / CC BY-SA exigen atribución: se muestra en la ficha de cada raza.
 * Reemplácelas por fotos propias cuando las tenga (y elimine el crédito).
 */
export const breedPhotoCredits: Record<string, PhotoCredit> = {
  "guzera": {
    "author": "TiagoLubiana",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0",
    "source": "https://commons.wikimedia.org/wiki/File:Gado_guzer%C3%A1_-_Fazenda_Carna%C3%BAba.jpg"
  },
  "nelore": {
    "author": "Eduardo Ferraz Pacheco de Castro e Sebastião de Oliveira",
    "license": "CC0",
    "licenseUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
    "source": "https://commons.wikimedia.org/wiki/File:Ocasi%C3%A3o_da_SH_e_Batuque_do_R.I..jpg"
  },
  "girolando": {
    "author": "teliocampos",
    "license": "Public domain",
    "licenseUrl": null,
    "source": "https://commons.wikimedia.org/wiki/File:Meio-sangue.jpg"
  },
  "romosinuano": {
    "author": "ILRI",
    "license": "CC BY 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0",
    "source": "https://commons.wikimedia.org/wiki/File:Romosinuano_cattle.jpg"
  }
};

/** Punto de interés de las fotos propias, para que la cabeza no quede cortada en celular. */
const focus: Record<string, string> = {
  "/images/razas/gyr.jpg": "12% 50%",
  "/images/razas/brahman-rojo.jpg": "72% 50%",
};
export const breedPhotoFocus = (url: string) => ({ objectPosition: focus[url] ?? "center" });
