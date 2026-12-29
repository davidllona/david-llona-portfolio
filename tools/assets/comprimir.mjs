// Comprime GLB animados con meshopt. El astronauta: node tools/assets/comprimir.mjs tools/assets/fuentes/astronauta.glb public/models/characters/astronauta.glb
// Woody pasa antes por tools/assets/woody.mjs, que lo prepara y luego llama a esta misma compresión
// (las fuentes sin comprimir se quedan en tools/assets/fuentes porque Blender no sabe abrir meshopt)
// Meshopt y no Draco: drei trae el decodificador de meshopt dentro del bundle, el de Draco lo pide a un CDN
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const STILL = 1e-4;

const restOf = (node, path) => ({ rotation: node.getRotation(), translation: node.getTranslation(), scale: node.getScale() })[path];

function atRest(channel) {
 const output = channel.getSampler().getOutput();
 const rest = restOf(channel.getTargetNode(), channel.getTargetPath());
 const value = [];
 for (let i = 0; i < output.getCount(); i++) {
  output.getElement(i, value);
  const same = value.every((v, k) => Math.abs(v - rest[k]) < STILL);
  const flipped = channel.getTargetPath() === "rotation" && value.every((v, k) => Math.abs(v + rest[k]) < STILL);
  if (!same && !flipped) return false;
 }
 return true;
}

// Un hueso que en ninguna animación se mueve de su postura de reposo no necesita pista: sin ella se queda igual en todas
const dropStill = () => (document) => {
 const channels = document.getRoot().listAnimations().flatMap((animation) => animation.listChannels());
 const moving = new Set(channels.filter((channel) => !atRest(channel)).map((channel) => `${channel.getTargetNode().getName()}/${channel.getTargetPath()}`));
 for (const channel of channels) {
  if (moving.has(`${channel.getTargetNode().getName()}/${channel.getTargetPath()}`)) continue;
  channel.getSampler().dispose();
  channel.dispose();
 }
};

// Los giros caben en enteros de 16 bits normalizados (lo admite glTF para las rotaciones) y así meshopt los comprime mucho mejor
const shortRotations = () => (document) => {
 const outputs = new Set(document.getRoot().listAnimations().flatMap((animation) => animation.listChannels().filter((channel) => channel.getTargetPath() === "rotation").map((channel) => channel.getSampler().getOutput())));
 for (const output of outputs) {
  const floats = output.getArray();
  output.setArray(Int16Array.from(floats, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))).setNormalized(true);
 }
};

export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });

export async function compress(document, options = {}) {
 await MeshoptEncoder.ready;
 await document.transform(dropStill(), resample(), shortRotations(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "high", ...options }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
 const [from, to = from] = process.argv.slice(2);
 const before = (await stat(from)).size;
 const document = await io.read(from);
 await compress(document);
 await io.write(to, document);
 const after = (await stat(to)).size;
 console.log(`${from}: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);
}
