# Sincronización en la nube con Cloudflare

## Por qué
Hoy los datos viven solo en el navegador de un dispositivo (IndexedDB). El dueño quiere ver y editar
lo mismo desde el teléfono y la computadora, con sus datos en la nube y no atados a un navegador.

## Objetivos
- Iniciar sesión en cualquier dispositivo y ver los mismos animes, mangas, personajes, tier lists,
  criterios, ajustes y desempates.
- Seguir funcionando sin internet: la app escribe primero en el dispositivo y sube los cambios
  cuando hay conexión.
- Las fotos y portadas subidas por el usuario también se sincronizan.
- Al iniciar sesión por primera vez, lo que ya está en el teléfono se sube sin perder nada.
- Base para el futuro importador de MyAnimeList.

## No objetivos
- Compartir listas o colaborar en tiempo real.
- Mezclar cambios dentro de un mismo registro (gana el cambio más reciente).
- Varias cuentas: es una app de una sola persona.

## Anti-objetivos
- Perder datos al iniciar o cerrar sesión, o por un choque entre dispositivos.
- Que la app deje de abrir cuando no hay internet o la API falla.
- Que otra persona pueda leer o modificar los datos del dueño.

## Enfoques considerados
1. **Cloudflare Worker + D1 (elegido por el dueño).** Nunca se pausa; plan gratis amplio
   (100 mil peticiones/día, 5 GB en D1). Requiere escribir una API pequeña.
2. Supabase: más rápido de armar, pero el proyecto gratis se pausa tras 7 días sin uso.
3. Firebase: Storage exige tarjeta; archivo en Drive/Gist: cambios simultáneos se pisan.

## Diseño

### Piezas
- **La app sigue en GitHub Pages** (`c-mac99.github.io/mi-anime`), así la PWA ya instalada en el
  teléfono sigue siendo la misma y conserva sus datos locales.
- **API en un Cloudflare Worker** (`mi-anime-api.<subdominio>.workers.dev`), solo para datos.
  Acepta peticiones únicamente desde el origen de la app (CORS).
- **Base de datos Cloudflare D1** con dos tablas: registros e imágenes. Las imágenes van en D1
  (ya están reducidas a ~700 px, decenas de KB) para no depender de R2, que pide tarjeta.
- **Publicación automática** desde GitHub Actions con `wrangler`: aplica las migraciones de D1 y
  publica el Worker en cada push. El token de Cloudflare vive como secreto del repositorio en
  GitHub; Claude nunca lo ve.

### Inicio de sesión
- Un solo usuario con una **clave personal** que el dueño elige y guarda como secreto
  `APP_PASSWORD` (en GitHub, que lo pasa al Worker).
- En Ajustes → **Cuenta**, el dueño escribe la clave una vez por dispositivo. El Worker
  devuelve una sesión firmada (HMAC con una llave derivada de la clave), válida por un año y
  guardada en el dispositivo. Cambiar la clave invalida todas las sesiones.
- Intentos fallidos: tras 5 fallos desde la misma IP en 15 minutos, se rechaza por 15 minutos.

### Datos
Tabla `records`: `kind`, `id`, `data` (JSON), `deleted` (borrado lógico),
`client_updated_at` (hora del cambio en el dispositivo; decide quién gana) y `rev`
(contador creciente del servidor; sirve de cursor para bajar cambios). Clave `(kind, id)`.

| kind        | id                          | data                    |
|-------------|-----------------------------|-------------------------|
| `entry`     | id del anime/manga          | `Entry`                 |
| `character` | id del personaje            | `Character`             |
| `list`      | id de la tier list          | `CustomList` completo   |
| `criteria`  | `anime` / `manga` / `waifu` | arreglo de `Criterion`  |
| `settings`  | `main`                      | `Settings`              |
| `pref`      | clave del desempate         | `{ winner }`            |

Tabla `images`: `id` aleatorio, tipo y bytes. Se sirven en `GET /img/<id>` sin sesión (nombres
imposibles de adivinar; no son datos sensibles) para poder usarlas en `<img>`.

### API
- `POST /login` `{password}` → `{token}`.
- `GET /sync?since=<rev>` → `{records, rev}`: lo que cambió desde ese cursor.
- `POST /sync` `{records}` → guarda cada registro solo si su `client_updated_at` es más reciente
  que el guardado; devuelve el nuevo `rev`.
- `POST /images` (bytes) → `{url}`.

### Motor de sincronización en la app
- Las pantallas siguen leyendo el estado local como hoy.
- Cada registro lleva `updatedAt` (hora del dispositivo), actualizado al editarlo.
- **Subir:** 1,5 s después de un cambio se comparan los registros con su última versión
  sincronizada y se suben solo los que cambiaron; los borrados viajan como `deleted`. Sin
  conexión quedan pendientes y se reintentan.
- **Bajar:** al abrir la app, al volver a ella y cada 60 s; se aplica lo que sea más reciente.
- **Imágenes:** con sesión, una foto nueva se sube y se guarda su URL; las que ya existen como
  data URL se suben en la primera sincronización. Sin sesión se siguen guardando localmente.
- **Primer inicio de sesión:** se baja todo, se mezcla con lo local (gana lo más reciente por
  registro) y se sube lo que falte.
- **Cerrar sesión:** pregunta si borrar los datos del dispositivo o conservarlos.
- La sección Cuenta muestra: "Sincronizado hace X", "Sin conexión, N cambios pendientes" o el
  error.

### Configuración que hace el dueño (una vez)
1. Crear cuenta en Cloudflare y elegir su subdominio de `workers.dev`.
2. Crear la base D1 `mi-anime` y pasar su **Database ID** (no es secreto).
3. Crear un token de API (plantilla "Edit Cloudflare Workers" + permiso D1 Edit).
4. Guardar en GitHub (Settings → Secrets → Actions): `CLOUDFLARE_API_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID` y `APP_PASSWORD`.
5. Pasar el subdominio de `workers.dev` para apuntar la app a la API.

## Decisiones de Claude (corregibles)
- La app se queda en GitHub Pages y el Worker es solo API (así no se pierde lo ya guardado en
  la PWA instalada, que vive en el origen de GitHub Pages).
- Clave personal en vez de código por correo (una sola persona; enviar correos desde
  Cloudflare complica mucho).
- Imágenes dentro de D1 en vez de R2.
- Gana el cambio más reciente por registro; una tier list entera es un solo registro.
- Bajar cambios al abrir, al volver y cada 60 s (sin tiempo real).

## Queda a criterio del constructor
- Estructura interna del Worker y del módulo de sincronización, reintentos y textos de la UI.
