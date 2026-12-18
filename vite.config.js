import { existsSync, readdirSync } from "node:fs";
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

// La versión rápida es otra página (cv/index.html): sin esto, /cv sin barra final caería en la del planeta.
// Su entradilla va ya en el HTML para que se pinte sin esperar al JavaScript
const quickPage = () => {
 const rewrite = (server) => {
  server.middlewares.use((request, _response, next) => {
   if (request.url === "/cv" || request.url.startsWith("/cv?")) request.url = request.url.replace("/cv", "/cv/");
   next();
  });
 };
 const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
 const lead = async (html, { path }) => {
  if (!path.startsWith("/cv/")) return html;
  const story = `${pathToFileURL(resolve("src/content/twisted.js")).href}?t=${Date.now()}`;
  const { STORY } = await import(story);
  return html.replace('<p class="hero__lead" id="resumen"></p>', `<p class="hero__lead" id="resumen">${escape(STORY.paragraphs[0])}</p>`);
 };
 return { name: "version-rapida", configureServer: rewrite, configurePreviewServer: rewrite, transformIndexHtml: lead };
};

const OUTSIDE = ["folio-2025-main", "Porfolio_3D_David_Llona", "assets-externos", "capturas", "dist"];

export default defineConfig({
 plugins: [react(), jukebox(), radio(), quickPage()],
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
