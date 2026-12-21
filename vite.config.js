import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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

// Los créditos del autocine salen de docs/CREDITOS.md: los autores de cada tabla, sin los recursos que no se usan
// ni los paquetes que no traen el nombre de quien los hizo
const CREDITS = "docs/CREDITOS.md";
const UNSIGNED = /^(—|autor: no figura|no figura)/i;
function readCredits() {
 const text = readFileSync(CREDITS, "utf8");
 const authors = new Map();
 let column = -1;
 for (const line of text.split("\n")) {
  if (!line.startsWith("|")) {
   column = -1;
   continue;
  }
  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
  if (column < 0) {
   column = cells.indexOf("Autor");
   continue;
  }
  const author = cells[column].replace(/\s*\(.*\)$/, "");
  if (/^-+$/.test(author) || UNSIGNED.test(author) || /no se usa|retirada/i.test(line)) continue;
  if (!authors.has(author.toLowerCase())) authors.set(author.toLowerCase(), author);
 }
 const fonts = text.match(/Letras de las cartas \(Google Fonts[^)]*\): ([^.]+)\./)?.[1].split(/, | y /) ?? [];
 return {
  authors: [...authors.values()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" })),
  inspiration: [...text.matchAll(/^## (.+) — (.+)$/gm)].map((match) => `${match[1]} de ${match[2]}`),
  fonts,
 };
}
const credits = () => ({
 name: "creditos",
 resolveId: (id) => (id === "virtual:creditos" ? "\0creditos" : null),
 load: (id) => (id === "\0creditos" ? `export default ${JSON.stringify(readCredits())};` : null),
 configureServer(server) {
  server.watcher.add(CREDITS);
 },
});

// La versión rápida es otra página (cv/index.html): sin esto, /cv sin barra final caería en la del planeta.
// Su contenido va ya montado en el HTML: se pinta, se lee y se indexa sin esperar al JavaScript
const quickPage = () => {
 let load = () => import(pathToFileURL(resolve("src/cv/page.js")).href);
 const rewrite = (server) => {
  server.middlewares.use((request, _response, next) => {
   if (request.url === "/cv" || request.url.startsWith("/cv?")) request.url = request.url.replace("/cv", "/cv/");
   next();
  });
 };
 return {
  name: "version-rapida",
  configureServer(server) {
   load = () => server.ssrLoadModule("/src/cv/page.js");
   rewrite(server);
  },
  configurePreviewServer: rewrite,
  async transformIndexHtml(html, { path }) {
   if (!path.startsWith("/cv/")) return html;
   const { header, main, aside } = await load();
   return html.replace(/<!--(cabecera|contenido|lateral)-->/g, (_, part) => ({ cabecera: header, contenido: main, lateral: aside })[part]());
  },
 };
};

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

const OUTSIDE = ["folio-2025-main", "Porfolio_3D_David_Llona", "assets-externos", "capturas", "dist"];

export default defineConfig({
 plugins: [react(), jukebox(), radio(), credits(), quickPage(), paintFirst(), looseWasm()],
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
