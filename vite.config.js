import { existsSync, readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { staticPages } from "./tools/seo/pages.js";

// La gramola pone toda la música del portfolio, que vive junta en public/musica: basta con dejar ahí un MP3 nuevo
const JUKEBOX = "public/musica";
const jukebox = () => ({
 name: "gramola",
 resolveId: (id) => (id === "virtual:gramola" ? "\0gramola" : null),
 load: (id) => (id === "\0gramola" ? `export default ${JSON.stringify(readdirSync(JUKEBOX).filter((file) => file.endsWith(".mp3")).sort().map((file) => `musica/${file}`))};` : null),
 configureServer(server) {
  server.watcher.add(JUKEBOX);
 },
});

// La radio del coche: cada carpeta de public/audio/radio es una emisora y sus MP3 se suman a las canciones que ya trae
const RADIO = "public/audio/radio";
const radio = () => ({
 name: "radio",
 resolveId: (id) => (id === "virtual:radio" ? "\0radio" : null),
 load(id) {
  if (id !== "\0radio") return null;
  const folders = existsSync(RADIO) ? readdirSync(RADIO, { withFileTypes: true }).filter((one) => one.isDirectory()) : [];
  const list = Object.fromEntries(folders.map(({ name }) => [name, readdirSync(`${RADIO}/${name}`).filter((file) => file.endsWith(".mp3")).sort().map((file) => `audio/radio/${name}/${file}`)]));
  return `export default ${JSON.stringify(list)};`;
 },
 configureServer(server) {
  if (existsSync(RADIO)) server.watcher.add(RADIO);
 },
});

// La pantalla de carga se pinta sin JavaScript: con la misma prioridad, three y React le quitarían la red a sus dibujos
const paintFirst = () => ({
 name: "pintar-primero",
 apply: "build",
 transformIndexHtml: {
  order: "post",
  handler: (html, { path }) => (path === "/index.html" ? html.replace(/<(script type="module"|link rel="modulepreload")/g, '<$1 fetchpriority="low"') : html),
 },
});

// Rapier trae su WebAssembly como texto dentro del JavaScript: 4,3 MB que hay que leer enteros antes de arrancar.
// En el build sale como archivo aparte, que pesa menos y se compila mientras se descarga
const RAPIER = "node_modules/@dimforge/rapier3d-compat/dist";
const looseWasm = () => ({
 name: "wasm-suelto",
 apply: "build",
 transform(code, id) {
  if (!id.endsWith(`${RAPIER}/rapier.mjs`)) return null;
  const inlined = /[\w$]+\.toByteArray\("[A-Za-z0-9+/=]{1000,}"\)\.buffer/;
  if (!inlined.test(code)) this.error("Rapier ya no lleva el WebAssembly como texto: revisar el plugin wasm-suelto");
  const file = this.emitFile({ type: "asset", name: "rapier.wasm", source: readFileSync(`${RAPIER}/rapier_wasm3d_bg.wasm`) });
  return { code: code.replace(inlined, () => `import.meta.ROLLUP_FILE_URL_${file}`), map: null };
 },
});

const OUTSIDE = ["folio-2025-main", "assets-externos", "capturas", "dist"];

export default defineConfig({
 // Varias páginas de verdad: una dirección que no existe da 404, no la portada
 appType: "mpa",
 plugins: [react(), jukebox(), radio(), staticPages(), paintFirst(), looseWasm()],
 optimizeDeps: { entries: ["index.html"], include: ["firebase/app", "firebase/app-check", "firebase/firestore/lite"] },
 build: {
  chunkSizeWarningLimit: 1500,
  rollupOptions: {
   input: { main: "index.html", cv: "cv/index.html" },
   output: {
    manualChunks(id) {
     if (!id.includes("node_modules")) return undefined;
     if (/node_modules\/(three|three-stdlib|troika-[^/]+|meshline|maath|camera-controls|detect-gpu|stats-gl|@monogrid|bidi-js|webgl-sdf-generator)\//.test(id)) return "three";
     if (/node_modules\/(react|react-dom|scheduler|@react-three|zustand|suspend-react|its-fine|react-reconciler|use-sync-external-store)\//.test(id)) return "react";
     return undefined;
    },
   },
  },
 },
 server: { watch: { ignored: OUTSIDE.map((folder) => `**/${folder}/**`) } },
});
