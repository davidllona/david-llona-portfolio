// El color de Woody va en los vértices del .glb: si cambia la paleta y no se rehace el modelo con tools/assets/woody.mjs, esto lo avisa
import * as THREE from "three";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { WOODY_LAYERS, WOODY_LAYER_BONES, WOODY_PALETTE } from "../src/characters/looks.js";

let failures = 0;
const check = (ok, text) => {
 if (!ok) failures += 1;
 console.log(`${ok ? "OK   " : "FALLO"} ${text}`);
};
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const root = (await io.read(new URL("../public/models/characters/woody.glb", import.meta.url).pathname)).getRoot();
const primitives = root.listMeshes().flatMap((mesh) => mesh.listPrimitives());
check(primitives.length === 1, `una sola llamada de dibujo (${primitives.length})`);

const colors = primitives[0].getAttribute("COLOR_0"), value = [];
const found = new Set();
for (let i = 0; i < colors.getCount(); i++) found.add(new THREE.Color().fromArray(colors.getElement(i, value)).getHexString());
const missing = Object.entries(WOODY_PALETTE).filter(([, spec]) => !found.has(spec.color.slice(1))).map(([name]) => name);
check(!missing.length && found.size === Object.keys(WOODY_PALETTE).length, `los vértices llevan la paleta${missing.length ? `; faltan ${missing}` : ""}`);

const clips = root.listAnimations();
check(clips.length === 60, `${clips.length} animaciones`);
const startOf = (clip) => Math.min(...clip.listChannels().map((channel) => channel.getSampler().getInput().getScalar(0)));
const late = clips.filter((clip) => startOf(clip) > 1e-3).map((clip) => clip.getName());
check(!late.length, `todas empiezan en cero${late.length ? `; no ${late}` : ""}`);
for (const [name, group] of Object.entries(WOODY_LAYERS)) {
 const bones = clips.find((clip) => clip.getName() === name).listChannels().map((channel) => channel.getTargetNode().getName());
 check(bones.length > 0 && bones.every((bone) => WOODY_LAYER_BONES[group].test(bone)), `${name} solo mueve ${[...new Set(bones)].join(", ")}`);
}
if (failures) process.exitCode = 1;
