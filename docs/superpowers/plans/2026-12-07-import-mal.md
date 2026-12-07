# Importar desde MyAnimeList — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Importar la exportación de MAL con nota rápida provisional y datos de AniList.
**Architecture:** Parser puro de XML → enriquecimiento por lotes con AniList (`idMal_in`) → fusión pura con el estado → página de importación. El puntaje usa `quickScore` solo si no hay criterios calificados.
**Tech Stack:** React + TS, DOMParser, DecompressionStream('gzip'), vitest.
**Spec:** `docs/superpowers/specs/2026-12-07-import-mal-design.md`

## Global Constraints
- Lotes de 50 ids a AniList; ante 429 esperar `Retry-After` (o 60 s) y reintentar el mismo lote, máximo 3 veces.
- Nota rápida = `quickScore × 10`, solo con 0 criterios calificados; `quickScore` 0 = sin nota.
- Nunca cambiar estado, progreso, scores ni plus de una obra existente.

## Review Focus
1. Archivo que no es de MAL o corrupto → mensaje claro, nada importado (test en Task 1).
2. Títulos con `&amp;` / CDATA → texto correcto (test en Task 1).
3. AniList caído a mitad → se importa igual con datos de MAL, sin portada (test en Task 2).
4. Importar dos veces el mismo archivo → no duplica (test en Task 2).
5. Obra con nota rápida y luego un criterio calificado → manda el ponderado (test en Task 3).

### Task 1: Parser de la exportación
**Files:** Create `src/lib/mal.ts`, `src/lib/mal.test.ts`
**Produces:** `interface MalItem { malId: number; kind: 'anime'|'manga'; title: string; type: string; total?: number; progress: number; status: Status; score: number }`;
`parseMalXml(xml: string): MalItem[]` (lanza `Error('Ese archivo no parece una exportación de MyAnimeList')`);
`readMalFile(file: Blob): Promise<MalItem[]>` (descomprime gzip si empieza con 1f 8b).
- [ ] Tests: anime con los 5 estados mapeados; manga con capítulos; título con `&amp;` y CDATA; XML sin `<myanimelist>` lanza el error. RED → implementar → GREEN → commit.

### Task 2: Enriquecer y fusionar
**Files:** Modify `src/lib/anilist.ts` (+ `fetchByMalIds(ids: number[], type: 'ANIME'|'MANGA', opts?: { sleep?: (ms:number)=>Promise<void> }): Promise<Map<number, MediaResult>>`); Create `src/lib/importMal.ts`, `src/lib/importMal.test.ts`
**Produces:** `planImport(state: AppState, items: MalItem[]): { fresh: MalItem[]; existing: MalItem[] }`;
`applyImport(state: AppState, items: MalItem[], media: Map<number, MediaResult>, now: number): AppState`.
- [ ] Tests: `fetchByMalIds` parte 120 ids en 3 llamadas y reintenta un 429; `applyImport` crea entries con `malId`, `quickScore`, estado y progreso, y portada de AniList; sin datos de AniList usa título de MAL; obra existente (por malId o anilistId) solo gana `malId`/`quickScore`/campos vacíos; importar dos veces no duplica. RED → implementar → GREEN → commit.

### Task 3: Nota rápida en el puntaje y la UI
**Files:** Modify `src/lib/types.ts` (`Entry.malId?`, `Rateable.quickScore?`), `src/lib/scoring.ts` (`ScoreResult.quick: boolean`), `src/lib/store.tsx` (`CollectionItem.quick`), `src/components/RankingView.tsx`, `src/components/RatingEditor.tsx` (`ScoreHero`), `src/pages/ListPage.tsx`; Test `src/lib/scoring.test.ts`
- [ ] Tests: sin criterios y `quickScore` 8.5 → score 85, quick true; con un criterio → ponderado, quick false; `quickScore` 0 → null. RED → implementar → GREEN.
- [ ] UI: etiqueta "nota rápida" en lista/ranking, punto en el tile de tier, aviso en la ficha. Build OK → commit.

### Task 4: Página de importación
**Files:** Create `src/pages/ImportMal.tsx`; Modify `src/App.tsx` (ruta `/importar`), `src/pages/Settings.tsx` (enlace).
- [ ] Flujo: instrucciones con enlace a la exportación → elegir archivo → resumen → importar con progreso → listo. Verificación: Playwright con un `.xml.gz` de prueba y AniList simulado: resumen correcto, obras creadas con portada, segunda importación agrega 0. Commit.
