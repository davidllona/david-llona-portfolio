# Versión antigua (mayo de 2026)

Copia ya construida de la web anterior, tal como estaba en el commit `3ed5041` (rama `version-anterior`). Se sirve en `/antiguo`. La build de la web nueva la copia tal cual; no la compila.

Respecto a aquel commit solo cambia lo de `tools/antiguo/rutas.patch`:

- Las rutas de modelos, imágenes y texturas cuelgan de `import.meta.env.BASE_URL` en vez de empezar por `/`.
- Sin Speed Insights, para no mezclar sus datos con los de la web nueva.
- `<meta name="robots" content="noindex">`.

## Regenerarla

Desde la raíz del repo:

```sh
git worktree add --detach ../antiguo-tmp 3ed5041
git -C ../antiguo-tmp apply "$PWD/tools/antiguo/rutas.patch"
(cd ../antiguo-tmp && npm ci && npx vite build --base=/antiguo/)
cp public/antiguo/README.md ../antiguo-tmp/dist/
rm -rf public/antiguo && cp -R ../antiguo-tmp/dist public/antiguo
git worktree remove --force ../antiguo-tmp
```

La rama `version-anterior` no se toca.
