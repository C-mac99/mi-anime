# Sincronización con Cloudflare — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que los datos de Mi Anime vivan en la nube (Cloudflare Worker + D1) y se sincronicen entre dispositivos, sin dejar de funcionar offline.

**Architecture:** La PWA sigue en GitHub Pages y sigue leyendo su estado local (IndexedDB). Un motor de sincronización convierte el estado en registros `(kind, id)`, detecta cambios por hash, los sube y baja cambios remotos por cursor `rev`, gana el más reciente. Un Worker `mi-anime-api` con D1 guarda registros e imágenes y autentica con una clave personal.

**Tech Stack:** React 19 + Vite + TS (app), Cloudflare Workers + D1 + wrangler 4 (API), vitest (pruebas), GitHub Actions + `cloudflare/wrangler-action@v3` (despliegue).

**Spec:** `docs/superpowers/specs/2026-12-07-sync-cloudflare-design.md`

## Global Constraints
- Worker: nombre `mi-anime-api`; URL `https://mi-anime-api.onilink1999.workers.dev`.
- D1: `database_name = "mi-anime"`, `database_id = "1692c28a-d4ad-4bef-b4a5-a0d75ec67f1a"`, binding `DB`.
- Secretos del repo: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `APP_PASSWORD` (pasa al Worker como secreto).
- CORS: solo `https://c-mac99.github.io`, `http://localhost:5173`, `http://localhost:4173`.
- Sesión: válida 365 días; firmada HMAC-SHA256 con llave = SHA-256(`"mi-anime:" + APP_PASSWORD`).
- Login: 5 fallos por IP en 15 min → 429 durante 15 min.
- App: subir 1,5 s después del último cambio; bajar al abrir, al volver visible y cada 60 s (solo con la pestaña visible).
- Textos de UI en español.

## Review Focus
1. **Primer login en un dispositivo vacío** (PC nueva) no debe pisar la nube con criterios/ajustes por defecto → los registros locales sin historial de sync tienen marca de tiempo 1 y pierden contra la nube (test en Task 2).
2. **Sin conexión / API caída**: la app abre y edita normal; los cambios quedan pendientes y el estado lo dice → test de `push` con `fetch` que lanza error (Task 4).
3. **Borrado en un dispositivo** debe borrar en el otro y no "resucitar" → test de tombstone en Task 2.
4. **Sesión vencida o clave cambiada** (401) → se cierra la sesión sin borrar datos locales y la UI pide la clave (Task 4).
5. **Fotos en data URL** no deben subirse dentro del JSON del registro → se suben a `/images` antes y se reemplazan por URL (Task 4).

---

### Task 1: Worker API + D1 + despliegue

**Files:**
- Create: `worker/package.json`, `worker/wrangler.toml`, `worker/tsconfig.json`
- Create: `worker/migrations/0001_init.sql`
- Create: `worker/src/index.ts` (router + CORS), `worker/src/auth.ts`, `worker/src/sync.ts`, `worker/src/images.ts`
- Create: `worker/test/auth.test.ts`
- Create: `.github/workflows/deploy-api.yml`

**Interfaces:**
- Produces HTTP:
  - `POST /login` `{password}` → `200 {token}` | `401` | `429`
  - `GET /sync?since=<rev>` (Bearer) → `{records: RemoteRecord[], rev: number}`
  - `POST /sync` (Bearer) `{records: RemoteRecord[]}` → `{rev: number, applied: number}`
  - `POST /images` (Bearer, body = bytes, `Content-Type` imagen) → `{url}`; `GET /img/<id>` → bytes con `Cache-Control: public, max-age=31536000, immutable`
  - `RemoteRecord = { kind: string; id: string; data: unknown | null; deleted: boolean; ts: number; rev?: number }` (`ts` = client_updated_at en ms)
- Produces `auth.ts`: `signToken(password: string, now: number): Promise<string>`, `verifyToken(token: string, password: string, now: number): Promise<boolean>`

SQL (`0001_init.sql`): `records(kind TEXT, id TEXT, data TEXT, deleted INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY(kind,id))`, índice en `rev`; `meta(k TEXT PRIMARY KEY, v INTEGER)` con `('rev',0)`; `images(id TEXT PRIMARY KEY, type TEXT, bytes BLOB, created INTEGER)`; `login_attempts(ip TEXT, at INTEGER)`.

POST /sync: por cada registro, `rev = meta.rev + 1` y `INSERT … ON CONFLICT(kind,id) DO UPDATE … WHERE excluded.ts >= records.ts`; todo en un `DB.batch`. Rechaza cuerpos > 5 MB y `kind` fuera de `entry|character|list|criteria|settings|pref`. Imágenes > 2 MB → 413.

- [ ] **Step 1: Pruebas de auth** — `worker/test/auth.test.ts`: token firmado con "clave" verifica true; con "otra" false; con `now` > exp (365 días + 1 ms) false; token alterado false.
- [ ] **Step 2: Correr** `cd worker && npx vitest run` → FAIL (no existe `auth.ts`).
- [ ] **Step 3: Implementar** `auth.ts` con Web Crypto (`crypto.subtle`), token `"<exp>.<firma base64url>"`.
- [ ] **Step 4: Correr** `npx vitest run` → PASS.
- [ ] **Step 5: Implementar** router, CORS (preflight `OPTIONS` 204), sync, images, rate limit y la migración.
- [ ] **Step 6: Prueba local** `npx wrangler d1 migrations apply mi-anime --local && npx wrangler dev --local --var APP_PASSWORD:prueba` y con curl: login correcto → token; login malo ×6 → el 6.º da 429; `POST /sync` dos registros → `rev` 2; `GET /sync?since=1` → solo el segundo; `POST /sync` con `ts` más viejo → no cambia; `POST /images` → url que responde los mismos bytes; sin token → 401; `OPTIONS` con Origin de GitHub Pages → cabeceras CORS.
- [ ] **Step 7: Workflow** `deploy-api.yml`: en push a `main` con cambios en `worker/**` o manual; `wrangler-action@v3` con `workingDirectory: worker`, `secrets: APP_PASSWORD`, comandos `d1 migrations apply mi-anime --remote` y `deploy`.
- [ ] **Step 8: Commit** `feat(api): worker de sincronización con D1`.

### Task 2: Registros y fusión (lógica pura de la app)

**Files:**
- Create: `src/lib/records.ts`
- Create: `src/lib/records.test.ts`
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)

**Interfaces:**
- Consumes: `AppState` (`src/lib/types.ts`), `RemoteRecord` (Task 1).
- Produces:
  - `type RecKey = string` (`"<kind>:<id>"`)
  - `toRecords(s: AppState): Map<RecKey, { kind: string; id: string; data: unknown }>`
  - `hashData(data: unknown): string` (JSON estable → hash corto)
  - `interface SyncMeta { cursor: number; synced: Record<RecKey, { h: string; ts: number }> }`
  - `localChanges(s: AppState, meta: SyncMeta, now: number): RemoteRecord[]` — cambiados (hash ≠ synced) con `ts = now`; claves en `synced` que ya no están → `deleted: true`.
  - `applyRemote(s: AppState, meta: SyncMeta, remote: RemoteRecord[]): { state: AppState; meta: SyncMeta }` — aplica un remoto si el local no tiene cambios pendientes o si `remote.ts >` la marca local; un local sin entrada en `synced` cuenta con marca 1.
  - `markPushed(meta: SyncMeta, pushed: RemoteRecord[]): SyncMeta`

- [ ] **Step 1: Pruebas** en `records.test.ts`:
  - `toRecords` de un estado con 1 entry, 1 character, 1 list, criterios, settings y 1 pref produce claves `entry:a1`, `character:c1`, `list:l1`, `criteria:anime|manga|waifu`, `settings:main`, `pref:<clave>`.
  - ida y vuelta: `applyRemote(initialState(), {cursor:0,synced:{}}, toRecords→RemoteRecord[] ts 5)` reconstruye el mismo estado.
  - dispositivo vacío: estado por defecto + remoto `criteria:anime` con pesos distintos y `ts: 2` → gana el remoto.
  - cambio local pendiente con `ts` 100 vs remoto `ts` 50 → se conserva el local.
  - tombstone: remoto `{kind:'entry', id:'a1', deleted:true, ts: 9}` borra `a1`; `localChanges` tras quitar `a1` de un meta que lo tenía → `{deleted:true}`.
- [ ] **Step 2:** `npx vitest run src/lib/records.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `records.ts`.
- [ ] **Step 4:** `npx vitest run` → PASS.
- [ ] **Step 5: Commit** `feat(sync): registros y fusión por última modificación`.

### Task 3: Cliente de la API

**Files:**
- Create: `src/lib/api.ts`, `src/lib/config.ts`

**Interfaces:**
- Produces: `API_URL = 'https://mi-anime-api.onilink1999.workers.dev'`;
  `login(password: string): Promise<string>`; `pull(token: string, since: number): Promise<{records: RemoteRecord[]; rev: number}>`;
  `push(token: string, records: RemoteRecord[]): Promise<{rev: number}>`; `uploadImage(token: string, dataUrl: string): Promise<string>`;
  `class AuthError extends Error` (401), `class RateLimitError extends Error` (429). Errores de red se propagan tal cual.

- [ ] **Step 1:** Implementar; verificar con `npm run build` → sin errores de tipos.
- [ ] **Step 2: Commit** `feat(sync): cliente de la API`.

### Task 4: Motor de sincronización + cuenta en Ajustes

**Files:**
- Create: `src/lib/sync.tsx` (`SyncProvider`, `useSync`)
- Create: `src/lib/sync.test.ts`
- Modify: `src/App.tsx` (envolver con `SyncProvider` dentro de `StoreProvider`)
- Modify: `src/pages/Settings.tsx` (sección **Cuenta** arriba)

**Interfaces:**
- Consumes: Task 2 y Task 3, `useStore()`.
- Produces: `useSync(): { status: 'off' | 'syncing' | 'ok' | 'offline' | 'error'; lastSync?: number; pending: number; error?: string; signIn(password: string): Promise<void>; signOut(wipe: boolean): Promise<void>; syncNow(): Promise<void> }`
- Persistencia: token y `SyncMeta` en idb-keyval (`mi-anime-token`, `mi-anime-sync`).
- `runSync(deps)` exportada para pruebas: sube imágenes data URL (`customCover`, `customImage`) con `uploadImage` y las reemplaza en el estado → `localChanges` → `push` → `markPushed` → `pull(cursor)` → `applyRemote`.

- [ ] **Step 1: Pruebas** en `sync.test.ts` con `api` falso: (a) `push` lanza `TypeError('Failed to fetch')` → status `offline`, `pending` = cantidad de cambios, estado intacto; (b) `pull` lanza `AuthError` → token borrado, status `off`, datos locales intactos; (c) un personaje con `customImage` data URL → se llama `uploadImage` y el registro subido lleva la URL, no `data:`.
- [ ] **Step 2:** `npx vitest run src/lib/sync.test.ts` → FAIL.
- [ ] **Step 3:** Implementar provider con disparadores: cambio de estado (debounce 1,5 s), `visibilitychange` a visible, intervalo 60 s si visible, al iniciar sesión.
- [ ] **Step 4:** `npx vitest run` → PASS.
- [ ] **Step 5: UI Cuenta:** sin sesión → campo de clave + "Conectar"; con sesión → "Sincronizado hace X" / "Sin conexión · N cambios pendientes" / error, botón "Sincronizar ahora" y "Cerrar sesión" (pregunta si borrar datos del dispositivo).
- [ ] **Step 6: Verificación** con el Worker local (Task 1, Step 6) y `VITE_API_URL=http://localhost:8787 npm run dev`: dos contextos de Playwright; en A conectar, crear anime → en B conectar → aparece; borrarlo en B → desaparece en A tras sincronizar.
- [ ] **Step 7: Commit** `feat(sync): motor de sincronización y cuenta`.

### Task 5: Publicar y verificar
- [ ] Push a `main`; confirmar que `deploy-api.yml` y `deploy.yml` terminan en `success` (`gh api repos/C-mac99/mi-anime/actions/runs`).
- [ ] El dueño conecta su teléfono y su PC con su clave y confirma que ve lo mismo.
