# Sincronización en la nube con Supabase

## Por qué
Hoy los datos viven solo en el navegador de un dispositivo (IndexedDB). El dueño quiere ver y editar
lo mismo desde el teléfono y la computadora, y que sus datos no dependan de un navegador.

## Objetivos
- Iniciar sesión en cualquier dispositivo y ver los mismos animes, mangas, personajes, tier lists,
  criterios, ajustes y desempates.
- Seguir funcionando sin internet: la app escribe primero en el dispositivo y sube los cambios
  cuando hay conexión.
- Las fotos y portadas subidas por el usuario también se sincronizan.
- Al iniciar sesión por primera vez, lo que ya está en el teléfono se sube sin perder nada.
- Base para el futuro importador de MyAnimeList (lo importado queda directo en la nube).

## No objetivos
- Compartir listas con otras personas o colaborar en tiempo real.
- Mezclar cambios dentro de un mismo registro (si se edita el mismo anime en dos dispositivos,
  gana el cambio más reciente).
- Cuentas para más gente: es una app de una sola persona.

## Anti-objetivos (sería un fracaso aunque funcione)
- Perder datos al iniciar sesión, al cerrar sesión o por un choque entre dispositivos.
- Que la app deje de abrir o quede en blanco cuando no hay internet o Supabase está pausado.
- Que otra persona pueda leer los datos del dueño.

## Restricciones
- Plan gratis de Supabase: 500 MB de base de datos, 1 GB de archivos. Un proyecto gratis se
  **pausa tras 7 días sin uso**; se reactiva desde el panel. Por eso la app debe seguir siendo
  local primero.
- App estática en GitHub Pages (sin servidor propio). La URL del proyecto y la clave pública
  (anon/publishable) van en el código; la seguridad la da Row Level Security.
- Se instala como PWA en iPhone/Android: un enlace mágico por correo abre el navegador y no la
  app instalada, así que el inicio de sesión usa un **código de 6 dígitos** por correo.

## Enfoques considerados
1. **Supabase (elegido por el dueño).** Postgres + Auth + Storage gratis, imágenes incluidas.
2. Firebase: buena sincronización, pero Storage exige registrar tarjeta; las fotos subidas no se
   sincronizarían bien.
3. Archivo en Google Drive / GitHub Gist: sin servicio nuevo, pero los cambios simultáneos se
   pisan y la autorización es engorrosa.

## Diseño

### Datos en Supabase
Una tabla genérica de registros, uno por cosa sincronizable:

| kind        | id                         | data                               |
|-------------|----------------------------|------------------------------------|
| `entry`     | id del anime/manga         | el objeto `Entry`                  |
| `character` | id del personaje           | el objeto `Character`              |
| `list`      | id de la tier list         | el `CustomList` completo           |
| `criteria`  | `anime` / `manga` / `waifu`| arreglo de `Criterion`             |
| `settings`  | `main`                     | `Settings`                         |
| `pref`      | clave del desempate        | `{ winner }`                       |

Columnas: `user_id` (dueño), `kind`, `id`, `data` (jsonb), `deleted` (borrado lógico),
`client_updated_at` (hora del cambio en el dispositivo, para decidir quién gana) y `updated_at`
(hora del servidor, puesta por un trigger, para saber qué bajar). Clave primaria
`(user_id, kind, id)`. RLS: cada usuario solo lee y escribe sus filas.

### Imágenes
Bucket `imagenes`, carpeta por usuario (`<user_id>/<aleatorio>.jpg`). Al subir una foto propia
(que hoy se guarda como data URL), la app la sube y guarda la URL pública en el registro.
Las fotos ya existentes en data URL se suben en la migración inicial. El bucket es público
para lectura con nombres imposibles de adivinar (no son datos sensibles); solo el dueño
puede subir o borrar en su carpeta. Sin sesión, las fotos siguen guardándose como data URL.

### Motor de sincronización
- La interfaz sigue leyendo el estado local como hoy (sin cambios en las pantallas).
- Cada registro lleva `updatedAt` (hora del dispositivo) que se actualiza al editarlo.
- **Subir:** tras cada cambio (con 1,5 s de espera) se compara el estado con la última
  versión sincronizada de cada registro y se suben solo los que cambiaron; los eliminados se
  suben como `deleted = true`. Si no hay conexión, quedan pendientes y se reintentan.
- **Bajar:** al abrir la app, al volver a ella y cada minuto mientras está abierta, se piden
  las filas con `updated_at` posterior al último cursor. Se aplican si su `client_updated_at`
  es más reciente que la copia local (gana el último cambio).
- **Primer inicio de sesión:** se bajan los datos de la nube y se mezclan con los locales
  (gana el más reciente por registro), y luego se sube todo lo local que falte.
- **Cerrar sesión:** pregunta si borrar los datos del dispositivo o conservarlos.

### Inicio de sesión
En Ajustes, sección **Cuenta**: correo → llega un código de 6 dígitos → se escribe en la app.
La sesión queda guardada. La sección muestra el estado: "Sincronizado hace X", "Sin conexión,
N cambios pendientes", o el error. Sin cuenta, la app funciona igual que hoy.

### Configuración que hace el dueño (una vez)
1. Crear la cuenta y un proyecto en supabase.com.
2. Pegar en el SQL Editor el script de tabla, RLS, trigger y bucket que entrega Claude.
3. Cambiar la plantilla del correo de Magic Link para que incluya el código `{{ .Token }}`.
4. Entregar la URL del proyecto y la clave pública (anon/publishable).
5. Después del primer inicio de sesión, desactivar el registro de usuarios nuevos.

## Decisiones de Claude (corregibles)
- Gana el cambio más reciente por registro; una tier list entera es un solo registro.
- Código por correo en vez de enlace mágico (por la PWA instalada).
- Bucket de imágenes público con nombres aleatorios en vez de privado con URLs firmadas
  (más simple y las imágenes no son sensibles).
- Cuántas veces se baja: al abrir, al volver a la app y cada 60 s (sin tiempo real).

## Queda a criterio del constructor
- Estructura interna del módulo de sincronización y su manejo de reintentos.
- Textos exactos de la sección Cuenta.
