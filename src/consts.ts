/**
 * Site identity in one place.
 *
 * The name and description travel to several places at once (`<title>`, meta
 * description, Open Graph, Twitter card, manifest and the `<h1>`) and used to
 * be copied by hand in each. Here they are written once.
 *
 * `astro.config.mjs` repeats `SITE_URL` as a literal on purpose: the config is
 * evaluated outside the `src/` module graph and cannot import from here. If the
 * domain changes, both must be touched.
 */

export const SITE_URL = "https://dondeayudar.com.co";

export const SITE_NAME = "¿Dónde puedo ayudar?";

export const SITE_TITLE = "¿Dónde puedo ayudar? — Zonas afectadas por el sismo";

export const PETS_NAME = "¿Dónde está mi mascota?";

export const PETS_TITLE = "¿Dónde está mi mascota? — Mascotas encontradas";

export const PETS_DESCRIPTION =
  "Fotos de mascotas encontradas en la calle después del sismo. Archivo de consulta.";

export const PRIVACY_NAME = "Privacidad";

export const PRIVACY_TITLE = "Privacidad — ¿Dónde puedo ayudar?";

export const PRIVACY_DESCRIPTION =
  "Qué se publica en este sitio, quién lo ve y cómo borrarlo.";

export const SITE_DESCRIPTION =
  "Mapa colaborativo de edificios afectados por el sismo en Colombia, los recursos que necesitan y los puntos donde donar.";

export const OG_IMAGE = "/og.png";

export const OG_IMAGE_ALT =
  "¿Dónde puedo ayudar? — mapa colaborativo de edificios afectados por el sismo y puntos de donación.";

export const ARCHIVE = true;
