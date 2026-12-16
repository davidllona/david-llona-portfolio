// Los modelos convertidos de los tres mundos van sin texturas: su color está en los vértices o en los materiales.
// Si uno sale de un solo tono es que el conversor ha perdido los materiales por el camino.
import { readdir } from "node:fs/promises";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const ROOT = new URL("../public/models/", import.meta.url);
const FOLDERS = ["cosmic", "twisted", "living/buildings", "living/court", "living/fauna", "living/flora", "living/navidad", "living/sea"];
// Cada concha del original es de un único naranja; las dos se reparten sueltas
const SINGLE = new Set(["living/sea/concha-1.glb", "living/sea/concha-2.glb"]);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });

function tonesOf(document) {
 const tones = new Set(), value = [];
 const key = (color) => color.slice(0, 3).map((c) => c.toFixed(2)).join();
 for (const mesh of document.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
   const colors = primitive.getAttribute("COLOR_0");
   for (let i = 0; colors && i < colors.getCount(); i++) tones.add(key(colors.getElement(i, value)));
   const material = primitive.getMaterial();
   if (material && !colors) tones.add(key(material.getBaseColorFactor()));
  }
 }
 return tones.size;
}

let failures = 0;
for (const folder of FOLDERS) {
 for (const file of (await readdir(new URL(`${folder}/`, ROOT))).filter((one) => one.endsWith(".glb")).sort()) {
  const path = `${folder}/${file}`;
  const tones = tonesOf(await io.read(new URL(path, ROOT).pathname));
  const ok = tones > 1 || (SINGLE.has(path) && tones === 1);
  if (!ok) failures += 1;
  console.log(`${ok ? "OK   " : "FALLO"} ${path}: ${tones} ${tones === 1 ? "tono" : "tonos"}`);
 }
}
if (failures) process.exitCode = 1;
