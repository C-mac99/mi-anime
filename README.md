# Mi Anime

App web personal (instalable en el celular) para llevar mis animes, mangas y waifus,
con rankings ponderados, tier lists estilo Smash (+ / • / −), sobrepuntuación, Plus y desempates VS.

## Cómo funciona el puntaje

- Cada criterio se califica de 1 a 10 en medios puntos; con **sobrepuntuación** puede llegar hasta 15.
- Puntaje = Σ(nota × peso) ÷ Σ(pesos que aplican) × 10.
- **No aplica** (criterios opcionales como Romance, Cierre, Nostalgia o Pareja): no cuenta y su peso se reparte.
- **Plus**: ese criterio pesa ×2 (configurable) solo para ese elemento.
- **Ranking libre** (con sobrepuntuación, puede pasar de 100 → tier EX) y **normal** (todo se recorta a 10).
- **Desempate VS**: solo cuando dos puntajes son idénticos con todos los decimales.

Tiers: EX ≥100 · S+ ≥97 · S ≥94 · S− ≥90 · A+ ≥87 · A ≥84 · A− ≥80 · B+ ≥77 · B ≥73 · B− ≥70 · C ≥60 · D <60.

## Datos

Todo se guarda en el dispositivo (IndexedDB). En **Ajustes → Respaldo** se descarga/carga un archivo JSON.
Portadas, datos de obras y personajes vienen de [AniList](https://anilist.co).

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # compila a dist/
```

Se publica sola en GitHub Pages con cada push a `main` (ver `.github/workflows/deploy.yml`).
En el repositorio: Settings → Pages → Source: **GitHub Actions**.
