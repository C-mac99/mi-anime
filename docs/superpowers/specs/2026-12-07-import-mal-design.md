# Importar desde MyAnimeList

## Por qué
El dueño ya tiene su historial en MyAnimeList y no quiere cargar cientos de obras a mano.

## Objetivos
- Importar el archivo de exportación de MAL (`.xml.gz` o `.xml`), de anime y de manga.
- Traer estado, episodios/capítulos vistos y la nota de MAL.
- Completar portada, formato, año, géneros y estudio desde AniList (por id de MAL).
- No duplicar ni pisar lo que ya existe en la app.
- Que el ranking quede armado desde el primer día con una **nota rápida** provisional.

## No objetivos
- Sincronización continua con MAL (es una importación puntual, repetible).
- Importar personajes favoritos de MAL.

## Decisión del dueño: nota de MAL = nota rápida (opción 1)
- La nota de MAL (1–10, 0 = sin nota) se guarda en `quickScore`.
- Si la obra **no tiene ningún criterio calificado**, su puntaje es `quickScore × 10` y se marca
  "nota rápida" en lista, ranking, tier list y ficha.
- En cuanto se califica cualquier criterio, manda el puntaje ponderado y la nota rápida deja de
  contar (queda visible como referencia en la ficha).
- Las vistas que apagan criterios o cambian pesos no cambian la nota rápida (no tiene criterios).

## Mapeo
| MAL | App |
|---|---|
| Watching / Reading | viendo |
| Completed | completado |
| On-Hold | pausa |
| Dropped | abandonado |
| Plan to Watch / Plan to Read | pendiente |

Progreso = `my_watched_episodes` / `my_read_chapters`; total = `series_episodes` / `manga_chapters`
(0 = desconocido). Tipo de MAL (TV, Movie, Manga, Light Novel…) se traduce al formato de la app.

## Duplicados
Una obra ya existe si coincide su `malId` o su `anilistId` (obtenido de AniList). Si existe: solo se
completan `malId`, `quickScore` y datos vacíos (portada, total, año…); nunca se cambian su estado,
progreso ni calificaciones.

## Flujo
Ajustes → **Importar de MyAnimeList** → elegir archivo → resumen ("Nuevos: 182 animes, 40 mangas ·
Ya estaban: 12") → **Importar** → barra de progreso mientras consulta AniList (lotes de 50, con
espera y reintento si AniList pide calma) → listo. Las obras que AniList no encuentre se importan
con el título de MAL y sin portada. Con sesión iniciada, todo se sube a la nube por la
sincronización normal.

## Decisiones de Claude (corregibles)
- La importación agrega todo de una vez al final (no a medias si se cierra la app a mitad).
- Las importadas sin nota en MAL (0) entran sin nota rápida: aparecen como "Sin calificar".
