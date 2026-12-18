# Dónde ayudar Cali

Mapa colaborativo de los edificios afectados por el sismo en Cali, los recursos que
necesitan, y los puntos donde donar.

Es un sitio estático con tres páginas: `/` (el mapa de Cali con Leaflet), `/mascotas`
(mascotas encontradas) y `/privacidad` (que publica un correo para pedir el retiro de un dato). Lee de Supabase las tablas `reports`, `updates`,
`offers`, `volunteers`, `centers`, `pets` y `stats`. En el mapa los **reportes** y los
**puntos de donación** son capas de datos que nunca se mezclan.

## Modo archivo

El sitio es un archivo de solo lectura del sismo del 10 de agosto de 2026. La bandera
`ARCHIVE` en `src/consts.ts` (`true`) hace que el cliente:

- lea cada tabla una sola vez (todas las filas, paginadas), sin sesión anónima, sin realtime
  y sin guardar sesión en el navegador; en `/` no carga ofertas, voluntarios ni mascotas;
- muestre todos los reportes (también los `cerrado`) y todos los puntos, sin vencimientos
  ni «Sin confirmar»;
- pida columnas explícitas (sin contacto), anule los datos de contacto (teléfono, WhatsApp,
  Instagram) al mapear cada fila y no renderice ningún
  control de escritura (publicar, cubrir, confirmar, borrar, novedades, voluntarios);
- muestre un aviso de archivo en todas las páginas, `/mascotas` incluida.

La migración `supabase/migrations/20261218110000_archive_lockdown.sql` cierra la base: borra las
policies de `insert` y `delete` (tablas y fotos de mascotas) y revoca los RPC comunales.
Las policies de `select` y los datos no se tocan. Además, las migraciones
`20261218120000_archive_hide_contacts.sql` y `20261218140000_archive_low.sql` revocan el
`select` de tabla de `reports`, `offers`, `volunteers`, `centers` y `pets` y lo reemplazan por
un `grant` por columnas que deja fuera todo `contact_*`, `pets.user_id` y `reports.status_by`,
y sacan esas tablas de `supabase_realtime`; `20261218130000_archive_purge_intakes.sql` borra
los `pet_intakes` pendientes. El bot de WhatsApp
(`supabase/functions/whatsapp-pets`) solo responde que el servicio cerró.

En un proyecto nuevo, correr `supabase/schema.sql` deja la base **abierta** (policies de
escritura incluidas): para el modo archivo hay que correr después la migración de cierre.

Para reabrir: poner `ARCHIVE = false`, volver a correr los bloques de policies y `grant`
correspondientes de `supabase/schema.sql`, devolver `grant select on public.<tabla> to anon,
authenticated` en `reports`, `offers`, `volunteers` y `centers` (`pets` recupera su `grant`
por columnas de `schema.sql`, nunca el de tabla: su contacto sigue privado), volver a agregar las
tablas a `supabase_realtime` (`alter publication supabase_realtime add table public.<tabla>`)
y quitar el aviso de cierre del bot.

## Dos tipos de datos

**Reportes.** Cualquiera los crea desde el formulario. Viven en Supabase
(`supabase/schema.sql`, cliente en `src/scripts/data/`) y son públicos: todo el mundo
ve todos los reportes, en tiempo real. Cada visitante recibe una sesión anónima de
Supabase, y las policies de RLS dejan que cada quien borre solo los suyos. Marcar un
recurso como cubierto es comunal y pasa por el RPC `set_resource_covered`, que no toca
ninguna otra columna. El sitio sigue siendo estático: el navegador habla directo con
Supabase usando la anon key.

**Puntos de donación.** Viven en la tabla `centers` de Supabase. Hay cinco tipos,
separados por la columna `type`: `acopio`, `albergue`, `sangre`, `healthcare` y
`municipio` (un pueblo entero que pide ayuda, que vence a los 30 días). `donations` lista
los insumos y `accepting_donations: false` marca un punto que no está recibiendo. Los
puntos `curado` los escribe un mantenedor con SQL; en el modo vivo, la policy de `insert`
dejaba además a cualquiera registrar uno `comunidad` de tipo `acopio`, y el RPC
`confirm_center` renovaba su vigencia — ambos cerrados por la migración de archivo.

Un visitante no tiene forma de escribir un punto curado: se editan en el dashboard de
Supabase (**Table Editor → centers**), que corre como `service_role` y se salta RLS. Tener
acceso al dashboard —o al repositorio— es el único "permiso de administrador" del
proyecto. Para agregar o corregir un punto, lee primero
[`supabase/README.md`](supabase/README.md). El cambio sale al aire de inmediato, sin deploy.

## Stack

Astro 7 en modo estático (sin adaptador ni SSR), Tailwind 4, Leaflet con teselas de
CARTO, GSAP y `@supabase/supabase-js`. Requiere Node >= 22.12 y pnpm. El build sale a
`dist/` y se despliega en cualquier host estático.

## Puesta en marcha

```sh
pnpm install
cp .env.example .env   # y llenar con las llaves del proyecto de Supabase
pnpm dev
```

Las variables `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` salen de
Project Settings → API; `PUBLIC_CARTO_KEY` es la llave de teselas de CARTO
(carto.com/basemaps/apikey). El prefijo `PUBLIC_` es lo que hace que Astro las inyecte en el
bundle del navegador, que es donde se usan; ambas son públicas por diseño y lo que
protege los datos es RLS, no el secreto de la llave. La `service_role` no va acá nunca.

Sin las variables el sitio igual levanta, pero queda vacío: reportes y puntos de donación
muestran un error en vez de cargar (`src/scripts/supabase.ts`). Las teselas del mapa se
piden con `?key=${PUBLIC_CARTO_KEY}` (`src/scripts/map.ts`), así que sin esa llave el mapa
base no está garantizado.

Para montar el backend desde cero: correr `supabase/schema.sql` tal cual en el SQL Editor
del proyecto y habilitar Authentication → Sign In / Providers → **Anonymous sign-ins**
(sin eso nadie puede insertar). Eso deja el proyecto abierto a escritura: para el modo
archivo, correr después, en orden, las cuatro migraciones `supabase/migrations/20261218*.sql`.

Para que `pnpm check` corra solo antes de cada commit, activa el hook versionado una vez:
`git config core.hooksPath .githooks`.

## 🧞 Comandos

Todos se corren desde la raíz del proyecto:

| Comando        | Acción                                                       |
| :------------- | :------------------------------------------------------------ |
| `pnpm install` | Instala las dependencias                                       |
| `pnpm dev`     | Servidor local en `localhost:4321`                             |
| `pnpm build`   | Construye a `./dist/`                                          |
| `pnpm preview` | Previsualiza el build antes de desplegar                       |
| `pnpm check`   | Typecheck (`astro check`); obligatorio antes de commitear      |
| `pnpm astro …` | CLI de Astro (`astro add`, `astro check`, `astro -- --help`)   |

## 📍 Geocodificación de direcciones

OpenStreetMap tiene numerados 1.086 edificios en toda Cali (~0,1%), así que
buscar la dirección casi nunca funciona. Lo que sí tiene es el callejero
completo — y la nomenclatura colombiana ya dice dónde cae el punto:

> `Calle 8B # 45-17` = sobre la Calle 8B, en el cruce con la Carrera 45, a 17 m
> de esa esquina.

`src/scripts/address.ts` interpreta la dirección y `src/scripts/grid.ts` calcula
el punto sobre la malla vial. Medido contra las direcciones que OSM sí tiene
numeradas: mediana 24 m, 65% por debajo de 50 m, 88% por debajo de 200 m.

Cuando eso no alcanza, `src/scripts/geocode.ts` baja por cuatro niveles: índice local de
direcciones → cálculo sobre la malla → Nominatim → clic manual en el mapa. Los dos
primeros funcionan sin red.

| Comando          | Acción                                                            |
| :--------------- | :----------------------------------------------------------------- |
| `pnpm geo:build` | Regenera `public/geo/` desde OpenStreetMap (~2 min, necesita red)   |
| `pnpm geo:eval`  | Mide la precisión del geocodificador y falla si baja del listón     |
| `pnpm og`        | Regenera `public/og.png` y los iconos del manifest                  |
| `pnpm zones:build` | Regenera las zonas afectadas (`scripts/build-affected-zones.mjs`)  |
| `pnpm wa:avatar` | Genera el avatar del bot de WhatsApp                                |
| `pnpm pets:seed` | Publica una tanda de mascotas desde `scripts/pets-seed.json` (ver `supabase/README.md`) |

`geo:build` consulta la API de Overpass y **no** corre como parte de `pnpm build`: los
índices de `public/geo/` están versionados en el repositorio, así que el sitio funciona
recién clonado.

`og` tampoco corre en el build, por otra razón: rasteriza texto con las fuentes del
sistema, y las del contenedor de Netlify no son las de un escritorio. Se ejecuta a mano,
se revisa el PNG con los ojos y el resultado se commitea.

## Despliegue

En producción: **https://dondeayudar.com.co**

El dominio está escrito en tres lugares y los tres tienen que coincidir:
`src/consts.ts` (`SITE_URL`), `astro.config.mjs` (`site`, que es lo que hace absolutas
las URLs de Open Graph) y `public/robots.txt` + `public/sitemap.xml`.

`netlify.toml` deja listo el despliegue en Netlify: `pnpm build` → `dist`, Node 22.12 y
las cabeceras de seguridad (CSP que solo permite Supabase, las teselas de CARTO y
Nominatim). Las tres variables `PUBLIC_*` (`PUBLIC_SUPABASE_URL`,
`PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_CARTO_KEY`) hay que configurarlas en Site settings →
Environment variables: tienen que existir en build time porque Astro las inyecta en el
bundle.

La Edge Function `whatsapp-pets` no sale por Netlify: `.github/workflows/edge-functions.yml`
la despliega a Supabase en cada push a `main` que toque `supabase/functions/` o
`supabase/config.toml`, y necesita los secretos de GitHub `SUPABASE_ACCESS_TOKEN` y
`SUPABASE_PROJECT_ID`.

Si el proyecto de Supabase cambia, actualizar también el dominio en la `connect-src` de
la CSP.

## Atribución

Los índices de `public/geo/` derivan de OpenStreetMap y se distribuyen bajo
[ODbL](https://www.openstreetmap.org/copyright). Las teselas del mapa son de
[CARTO](https://carto.com/attributions).

## Licencia

Código bajo licencia MIT — ver [LICENSE](LICENSE).
