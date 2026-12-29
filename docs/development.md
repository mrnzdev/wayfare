# Wayfare — tours por Uruguay

Sitio para agencias de turismo uruguayas, construido sobre el design system **Wayfare**.
TanStack Start (React 19, SSR) desplegado en Cloudflare Workers. Los tours y sus salidas viven en Cloudflare D1 y la agencia los edita en `/admin`.

## Comandos

```bash
pnpm db:migrate # crea las tablas en la base D1 local (una vez, y después de cada migración nueva)
pnpm db:seed    # carga el catálogo de ejemplo en la base local (borra lo que haya de la agencia)
pnpm dev        # http://localhost:3000 (genera tokens.css y arranca Vite)
pnpm test       # tests de búsqueda, fechas, marca, reservas, pagos, emails y panel (node --test)
pnpm typecheck  # TypeScript estricto
pnpm check      # Biome: formato + lint
pnpm build      # build de producción para Workers
pnpm deploy     # build + wrangler deploy
```

## Estructura

```
src/
  design/tokens.json        Fuente única de tokens (exportada del design system)
  styles/app.css            Tailwind v4 + shadcn + utilidades Wayfare (container-page, type-label)
  styles/tokens.css         Generado: @theme de Tailwind, paleta Wayfare y variables de shadcn
  components/ui/            Componentes shadcn/ui (Base UI), con el estilo Wayfare. Son nuestros: se editan acá
  components/wayfare/       Bloques de la agencia armados con components/ui (TourCard, BookingPanel, SearchBar, TourMap…)
  components/page.tsx       Layout de página: Section, H1–H4, Grid, Rail, Split, Aside, Stack
  components/site.tsx       Header/footer de la agencia, links con el router
  pages/                    Una página por pantalla (Home, Salidas, Tour, Checkout, …)
  routes/                   Rutas finas: validan la URL, cargan datos y renderizan la página
  lib/utils.ts              cn() configurado con la escala tipográfica y tamaños de Wayfare
  lib/search.ts             Filtros, URL ↔ filtros y reglas de búsqueda (puro, con tests)
  lib/catalog.ts            Tipos del catálogo y cómo se arma un tour con sus salidas (agotado, lugares y etiqueta salen de las salidas)
  lib/tour-input.ts         Validación de lo que manda el panel (puro, con tests)
  lib/access.ts             Verificación del token de Cloudflare Access (puro, con tests)
  server/catalog.ts         Lectura del catálogo desde D1 (server functions)
  server/admin.ts           Panel: tours, salidas, reservas y lista de espera, siempre detrás de requireAdmin
  pages/admin/              Pantallas del panel
  data/agency.ts            La agencia: nombre, logo, contacto, políticas y contenido de la home
  data/sample.ts            Catálogo de ejemplo: lo carga `pnpm db:seed` y lo usan los tests
migrations/                 Esquema de D1 (catálogo, reservas, pagos, lista de espera y avisos; cada fila con agency_id)
scripts/tokens.mjs          tokens.json → src/styles/tokens.css
scripts/seed.ts             Catálogo de ejemplo → base D1 local
```

## Componentes (shadcn/ui)

- Agregar un componente: `pnpm exec shadcn add <nombre>`; después ajustarlo al estilo Wayfare en `components/ui/` (alturas `h-control-*`, `rounded-pill`/`rounded-md`, foco `focus-visible:outline-2 … outline-ring`, textos en español).
- Importar `cn` desde `#/lib/utils`, nunca desde `"cn"`: el de utils conoce `text-small`, `text-h2`, `shadow-raised`, etc.
- `/sistema` muestra todos los componentes en claro y oscuro: es la referencia de uso.
- Links con forma de botón: `ButtonLink` (`components/wayfare/link.tsx`).

## Rutas

| Ruta | Página |
|---|---|
| `/` | Home |
| `/salidas` | Búsqueda con filtros y mapa. El estado vive en la URL (`?tipo=playa&vista=mapa`). Fechas: `?mes=2027-01` o `?desde=2027-01-02&hasta=2027-01-06` (el viaje entero tiene que entrar) |
| `/tours/$slug` | Detalle del tour; si todas las fechas están agotadas muestra la lista de espera |
| `/checkout?reserva=…` | Datos y pago de una reserva con lugares guardados; sin reserva redirige a `/salidas` |
| `/confirmacion?reserva=…` | La reserva: falta el pago (con botón para pagar), cupón pendiente, pagada o cancelada; archivo .ics para el calendario |
| `/api/pagos/mercadopago` | Webhook de Mercado Pago (solo actúa con firma válida) |
| `/pago-simulado?reserva=…` | Solo en `pnpm dev` sin credenciales: simula el checkout de Mercado Pago |
| `/mis-viajes` | Las reservas y tours guardados en este dispositivo; las de otro se buscan con código + email |
| `/nosotros`, `/contacto`, `/privacidad` | La agencia, cómo contactarla y qué hace con los datos (salen de `data/agency.ts`) |
| `/creditos` | Autoría y licencia de cada foto |
| `/sistema` | Sistema de diseño (componentes, colores, tipografía), sin indexar |
| `/sitemap.xml`, `/llms.txt` | El sitio para buscadores y agentes |
| `/admin` | Panel de la agencia: tours (publicar, ocultar, editar) y sus salidas, detrás de Cloudflare Access |
| `/admin/tours/$id` | Editar un tour y sus salidas (`nuevo` crea uno) |
| `/admin/reservas` | Reservas: esperando pago, pagadas o canceladas; marcar pagada (pago fuera de Mercado Pago), cancelar, escribirle al viajero |
| cualquier otra | 404 con búsqueda y tours sugeridos (responde HTTP 404) |

## Convenciones

- **El design system manda.** Los componentes replican el design system tal cual; los cambios de diseño se hacen ahí primero y se traen acá. Respetar las *Consistency rules* del design system (escala de espaciado, tipografía, alturas de controles, contenedor único).
- **Links:** los componentes usan `WfLink`; el sitio inyecta `AppLink`, que navega con el router para rutas internas.
- **Temas:** claro por defecto, oscuro según el sistema operativo (`prefers-color-scheme`), o forzado con `data-theme` en `<html>`.
- **Agencia:** todo lo que cambia de una agencia a otra vive en `src/data/agency.ts` (nombre, dominio, logo, contacto, políticas, textos y destinos de la home, links del footer). Para adaptar el sitio a otra agencia se edita ese archivo, no las páginas. Las cifras de política (`confirmHours`, `holdMinutes`, `freeUntilDays`, `installments`) se escriben una sola vez en `policy` y los textos que las mencionan se arman a partir de ellas. Los títulos de página usan `pageTitle()`.
- **Colores y tipografías por agencia:** `theme` en `src/data/agency.ts` (opcional; sin él, la paleta y las fuentes del design system). La agencia da un color de marca, opcionalmente un color de resaltado y sus fuentes con la hoja que las carga:

  ```ts
  theme: {
  	brand: "#1f4e9c",
  	highlight: "#ffd166",
  	fonts: { display: "Fraunces", body: "Inter", href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600..800&family=Inter:wght@400..700&display=swap" },
  },
  ```

  `src/lib/brand.ts` deriva el resto en claro y oscuro (presionado, texto sobre la marca, texto de marca sobre el fondo) y garantiza el contraste: 4,5:1 para texto y 3:1 para la marca sobre el fondo oscuro. En claro se respeta el color exacto salvo que su texto no se lea. Llega como un `<style>` en el `<head>` (sin parpadeo). Colores que no sean `#rrggbb`, nombres de fuente con caracteres raros o una hoja que no sea `https` se ignoran. La fuente mono (etiquetas, códigos) es siempre la del design system.
- **Fotos:** `public/photos/<tour>/<n>.jpg` (1600 px) y `<n>-sm.jpg` (800 px), de Wikimedia Commons con licencias CC. Autor, licencia y texto alternativo viven en `src/data/photos.ts`; las licencias BY/BY-SA exigen mantener `/creditos` y el crédito en la galería.
- **Español rioplatense con voseo**, montos en pesos `$ 19.600`, fechas `vie 15 ene` (ver `components/wayfare/lib.ts`).

## Mapas

- **MapLibre GL JS** (`react-map-gl/maplibre`) con mosaicos vectoriales gratuitos de **OpenFreeMap** (estilo Positron, datos de OpenStreetMap). Sin API key ni costo por carga.
- `components/wayfare/map-style.ts` repinta el mapa base con los tokens de Wayfare y lo vuelve a pintar al cambiar de tema.
- `TourMap` (búsqueda): precios como marcadores, agrupación con `supercluster`, tarjeta del tour al tocar un precio (sobre el mapa en escritorio, abajo en celulares), "Buscar en esta zona".
- `RouteMap` (tour): recorrido punteado y paradas numeradas; zoom con Ctrl/⌘ + rueda o dos dedos para no robar el scroll de la página.
- MapLibre carga solo en el navegador y en su propio chunk (~1 MB). Su worker se copia a `public/maplibre/` con `scripts/maplibre-worker.mjs` (lo hacen `pnpm dev` y `pnpm build`).
- Para tener los mosaicos propios: generar un extracto PMTiles de Uruguay, subirlo a R2 y apuntar la fuente `openmaptiles` ahí.

## Datos y panel

- **Base de datos:** Cloudflare D1, binding `DB` en `wrangler.jsonc`. Un tour guarda sus datos y el contenido de su página como JSON (siempre se leen y escriben enteros); las salidas son filas propias, porque se editan de a una y las reservas las referencian. Toda fila tiene `agency_id` y toda consulta filtra por él.
- **Lugares y reservas** (`lib/bookings.ts`): cada salida tiene una capacidad; los lugares que quedan son la capacidad menos las reservas activas, y de ahí salen «Últimos lugares» (4 o menos) y «Agotada». El personal solo marca «garantizada» o cierra una fecha. «Reservar» guarda los lugares (`holdSeats`) con un único `INSERT … SELECT` que solo inserta si siguen libres: D1 escribe de a una, así que dos personas no pueden quedarse con el último lugar. La reserva guardada vence sola a los `policy.holdMinutes` (no hay tarea de limpieza: una reserva vencida simplemente deja de contar). El total lo calcula la base. Las páginas de la reserva usan su id aleatorio (`?reserva=…`); el código corto (`WF-7Q2K`) es solo para decirlo. Una salida con reservas no se puede borrar (clave foránea sin cascada). `bookings.test.ts` corre estas mismas consultas sobre SQLite con las migraciones reales.
- **Pagos (Mercado Pago, Checkout Pro)** (`lib/payments.ts`, `server/payments.ts`): se paga al reservar, en pesos. «Ir a pagar» crea un link de pago con el total que calculó la base y lo vence cuando vence la reserva. Mientras falta el pago, los lugares quedan guardados `policy.holdMinutes`; un cupón de Abitab o Redpagos los guarda hasta que vence. Un pago aprobado, en pesos y por el total, deja la reserva pagada (confirmada); un reintegro la cancela. El efecto de un pago siempre sale de leerlo en Mercado Pago con el token de la agencia: el webhook solo dice qué pago mirar, y solo se le hace caso con firma válida (`x-signature`). Al volver de Mercado Pago, la página lee ese pago enseguida sin esperar el webhook. Todo es idempotente (Mercado Pago reintenta). `payments.test.ts` corre estas reglas sobre SQLite.
- **Configurar Mercado Pago:** en Mercado Pago Developers, crear una aplicación (Checkout Pro) con la cuenta de la agencia. Guardar el *Access Token* como secreto (`pnpm wrangler secret put MP_ACCESS_TOKEN`). En *Webhooks*, poner `https://<dominio>/api/pagos/mercadopago`, marcar el evento *Pagos* y guardar la *clave secreta* que muestra (`pnpm wrangler secret put MP_WEBHOOK_SECRET`). Las cuotas sin recargo que promete el sitio (`policy.installments`) se configuran en la cuenta de Mercado Pago (las paga la agencia). Para probar con dinero ficticio: credenciales de prueba (empiezan con `TEST-`, abren el sandbox) en `.dev.vars` (no se sube al repo). Sin credenciales, `pnpm dev` usa `/pago-simulado`, que aplica el pago por el mismo código; un build de producción sin credenciales no deja pagar.
- **Emails de reserva** (`lib/emails.ts` los escribe, `server/email.ts` los manda con Cloudflare Email Sending): al viajero cuando manda la reserva (código y link para pagar), cuando se paga (punto de encuentro, hasta cuándo cambia gratis) y cuando se cancela; a `AGENCY.email.staff` por cada reserva nueva y cada pago (no cuando el personal mismo marca o cancela). Salen después de la respuesta y un error solo queda en el log: un email nunca frena una reserva ni un pago. Solo se mandan cuando la reserva cambia de verdad, así un webhook repetido no manda dos. Con `pnpm dev` no se envían: se ven en la consola y en `.wrangler/tmp/email/`.
- **Configurar los emails:** el dominio de `AGENCY.email.from` tiene que estar habilitado para enviar en la cuenta de Cloudflare (`pnpm wrangler email sending enable <dominio>`, que agrega SPF y DKIM al DNS de esa zona). Las respuestas van a `AGENCY.contact.email`. Con el plan gratis de Workers solo se puede mandar a direcciones verificadas de la cuenta; para mandarle a cualquier viajero hace falta Workers Paid.
- **El sitio** carga el catálogo publicado en cada pedido (loader de `__root`, 1 minuto en caché en el navegador) y muestra solo las salidas desde hoy. Las páginas lo leen con `useCatalog()`; las funciones de búsqueda reciben los tours como parámetro.
- **Recordatorios:** un Cron Trigger diario (12:00 UTC, 9:00 en Montevideo) manda el email del viaje dos días antes y el aviso del cupón de Abitab/Redpagos que vence en los próximos dos días, una vez por reserva (`booking_emails`). Los enlaces usan `SITE_ORIGIN` (o `https://<AGENCY.domain>`). La misma corrida avisa a la lista de espera (`src/server/waitlist.ts`): cada persona recibe un email por cada fecha con lugar en los meses que pidió, una sola vez (`waitlist_notices`). Guardar salidas o cancelar una reserva en el panel avisa en el momento. Para probarlo en local: `curl "localhost:3000/cdn-cgi/handler/scheduled"`.
- **Producción, la primera vez:** `pnpm wrangler d1 create wayfare`, pegar el id que devuelve en `wrangler.jsonc` y `pnpm wrangler d1 migrations apply DB --remote`. Nunca correr `db:seed` contra producción.
- **Acceso al panel (Cloudflare Access):** en Zero Trust → Access → Applications, crear una aplicación *Self-hosted* para `<dominio>/admin` con una política que permita los emails del personal de la agencia. Copiar el *Application Audience (AUD) tag* y el dominio del equipo (`<equipo>.cloudflareaccess.com`) a `ACCESS_AUD` y `ACCESS_TEAM_DOMAIN` en `wrangler.jsonc`. El servidor verifica el token de Access en cada pedido del panel (cabecera, o la cookie `CF_Authorization` en las llamadas a server functions) y exige que las escrituras salgan del propio sitio. Sin esas variables, el panel solo abre con `pnpm dev`; un build de producción lo rechaza.

## Staging

`wayfare-staging` es un Worker aparte con su propia base D1 (`env.staging` en `wrangler.jsonc`), con el catálogo de ejemplo, para probar Access y Mercado Pago (credenciales de prueba) antes de producción. Sus páginas piden no ser indexadas.

```bash
pnpm deploy:staging       # build de staging + deploy a https://wayfare.orbe.studio
pnpm db:migrate:staging   # migraciones en la base de staging
pnpm db:seed:staging      # catálogo de ejemplo en la base de staging (borra lo que haya de la agencia)
```

Los comandos de base de datos nombran `--config wrangler.jsonc --env staging`: después de un build, wrangler sigue la configuración de ese build, y así nunca apuntan a producción por accidente. `db:seed` no tiene opción para producción.

- **Dominio:** `wayfare.orbe.studio` (también responde en `workers.dev`). Hace falta un dominio propio para que Access cubra solo `/admin`: en `workers.dev` cubre todo el sitio, incluidos los avisos de Mercado Pago.
- **Access:** aplicación *Self-hosted* para `wayfare.orbe.studio` con ruta `admin`; su AUD y el dominio del equipo van en `env.staging.vars`.
- **Emails:** salen de `reservas@wayfare.orbe.studio` (`EMAIL_FROM`); las notas al personal van al secreto `EMAIL_STAFF` (`pnpm wrangler secret put EMAIL_STAFF --env staging`). Con el plan gratis de Workers solo llegan a direcciones verificadas en *Email Routing → Destination Addresses*.
- **Turnstile:** la lista de espera y el checkout piden el chequeo anti-bots antes de guardar o mandar emails (`src/server/turnstile.ts`). La clave pública va en `VITE_TURNSTILE_SITEKEY` (en `deploy:staging`) y la secreta en el secreto `TURNSTILE_SECRET` (`pnpm wrangler secret put TURNSTILE_SECRET --env staging`). Sin secreto, los formularios se rechazan; en local se usan las claves de prueba de Cloudflare. El widget de Cloudflare solo acepta `wayfare.orbe.studio`: en `workers.dev` estos formularios no pasan el chequeo.
- **Mercado Pago:** credenciales de prueba como secretos de staging (`pnpm wrangler secret put MP_ACCESS_TOKEN --env staging --config wrangler.jsonc`, y lo mismo con `MP_WEBHOOK_SECRET`), y el webhook del modo de prueba apuntando a `https://<staging>/api/pagos/mercadopago`.

## Pendiente

- Reintegros: hoy se hacen en Mercado Pago a mano (cuando llega el aviso, la reserva queda cancelada). Si un pago se aprueba después de que venció la reserva y ya no hay lugar, la reserva no se confirma: le llega un aviso al personal y se ve en el panel, para reintegrar o reubicar a mano.
- Varias agencias: cada una con su cuenta de Mercado Pago (OAuth de Mercado Pago en lugar de un token por variable).
- «Mis viajes» recuerda reservas por dispositivo (localStorage). Con emails, mandar un enlace de acceso para verlas en cualquier lado.
- Si aparecen bots guardando lugares, el mismo chequeo en `holdSeats` (hoy solo en la lista de espera y el checkout).
- En el panel: borrar tours; varias agencias (hoy `AGENCY` está en código y la base ya separa por `agency_id`).
- Idiomas EN/PT: no hay selector hasta que existan las traducciones (un control que no hace nada confunde).
- Fotos propias de la agencia (R2 / Cloudflare Images) en lugar de las de Wikimedia Commons.
- Página de términos y condiciones completa (hoy el checkout muestra un resumen, `TERMS` en `src/data/agency.ts`).
