import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { attribute, cos, mix, positionLocal, sin, vec3 } from "three/tsl";
import { Ambient } from "../../../audio/Ambient";
import { amount } from "../../../experience/effects/billboards";
import { trailPush } from "../../../experience/environment/trail";
import { lambert } from "../../../experience/materials";
import { player } from "../../../experience/state";
import { uniforms } from "../../../experience/theme";
import { BUSH_LEAF } from "../flora/species";
import { tintLawn } from "../groundColor";
import { randomFrom } from "../../../kit/geometry";
import { FALL, leafyTrees } from "../life/fall";
import { WATER_LEVEL, grassAmount, groundHeight, isGrassy, living } from "../layout";
import { recolor, relight } from "./look";

tintLawn(-0.035, -0.06, 0.004);
recolor({
 oak: [["#b5541f", "#ec9a3c"], ["#a8481c", "#e07b2e"], ["#c4721f", "#f2b548"]],
 maple: [["#b32a1c", "#ea6a34"], ["#9f2318", "#dc4a2a"], ["#c03d1e", "#f0843c"]],
 poplar: [["#cf9a1c", "#f6d24c"], ["#d8a424", "#f9dc60"]],
 birch: [["#d2a01c", "#f7d650"], ["#c98f1a", "#f0c23e"]],
 cherry: [["#a8322a", "#e8794a"], ["#b23c34", "#ee8a58"]],
 willow: [["#a8922c", "#dcc65a"]],
});
BUSH_LEAF.splice(0, 3, ["#8a7a2c", "#c9b44e"], ["#a8602a", "#dd9a48"], ["#6f7f34", "#b0b455"]);
const DRY = { oak: ["#d8762a", "#e99a3e", "#b5541f"], maple: ["#c93a20", "#e8642e", "#f08a3c"], poplar: ["#eec23c", "#f6d860"], birch: ["#f0c83e", "#e2ac2c"], cherry: ["#d85a38", "#b8382c"], willow: ["#cdb648", "#b59a34"], old: ["#d8762a", "#e99a3e", "#c4721f"] };
for (const [kind, colors] of Object.entries(DRY)) Object.assign(FALL.crowns[kind], { colors, petal: false });
Object.assign(FALL, { count: 1300, calm: 0.8 });
relight({
 day: { hemiSky: "#f0e6da", hemiGround: "#a07a48", sun: "#ffc880", sunPower: 3.5, hemiPower: 1.25, fog: "#ecd9ba", background: "#ecd9ba", skyTop: "#6fa6d2", skyHorizon: "#f3dfbc", sunFrom: [-0.66, 0.5, 0.5] },
 dusk: { sun: "#ff8a3e", fog: "#e89666", background: "#e89666", skyHorizon: "#ff9650", sunFrom: [-0.86, 0.26, 0.36] },
});

const LITTER = { count: 3600, spread: 1.6, lift: 0.55 };

// La hojarasca se amontona bajo cada copa y se aclara hacia fuera
function createLitter(count) {
 const random = randomFrom(0.63), color = new THREE.Color();
 const trees = leafyTrees().map((tree) => ({ ...tree, weight: tree.spread * tree.spread }));
 const total = trees.reduce((sum, tree) => sum + tree.weight, 0);
 const home = [], seed = [], tint = [];
 for (let tries = 0; seed.length < count * 3 && tries < count * 6; tries++) {
  let pick = random() * total;
  const tree = trees.find((one) => (pick -= one.weight) <= 0) ?? trees[0];
  const angle = random() * Math.PI * 2, reach = 0.3 + random() ** 0.8 * tree.spread * LITTER.spread;
  const x = tree.x + Math.cos(angle) * reach, z = tree.z + Math.sin(angle) * reach, y = groundHeight(x, z);
  if (y < WATER_LEVEL + 0.08) continue;
  // Sobre la hierba alta se quedan posadas en las puntas, no en el suelo
  home.push(x, y + 0.03 + random() * 0.05 + grassAmount(x, z) * (0.12 + random() * 0.16), z);
  seed.push(random(), random(), random());
  tint.push(...color.set(tree.crown.colors[Math.floor(random() * tree.crown.colors.length)]).multiplyScalar(0.7 + random() * 0.3).toArray());
 }
 const shape = new THREE.Shape();
 shape.moveTo(-0.5, 0);
 shape.quadraticCurveTo(-0.1, 0.36, 0.5, 0);
 shape.quadraticCurveTo(-0.1, -0.36, -0.5, 0);
 const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.ShapeGeometry(shape, 3).rotateX(-Math.PI / 2));
 for (const [name, values] of [["home", home], ["seed", seed], ["tint", tint]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), 3));
 geometry.instanceCount = seed.length / 3;
 return geometry;
}

// El rastro que dobla la hierba es el que levanta las hojas: suben, giran y vuelven a caer cuando se apaga
function createLitterMaterial() {
 const { uTime } = uniforms;
 const home = attribute("home", "vec3"), seed = attribute("seed", "vec3");
 const push = trailPush(home.xz);
 const kick = push.z.mul(mix(0.35, 1, seed.x));
 const tumble = kick.mul(mix(3, 8, seed.y)).add(seed.z.sub(0.5).mul(0.7));
 const turn = seed.y.mul(6.28).add(kick.mul(2.5));
 const p = positionLocal.mul(mix(0.17, 0.3, seed.z));
 const tilted = vec3(p.x, p.x.mul(0.18).add(p.z.mul(sin(tumble))), p.z.mul(cos(tumble)));
 const turned = vec3(tilted.x.mul(cos(turn)).add(tilted.z.mul(sin(turn))), tilted.y, tilted.z.mul(cos(turn)).sub(tilted.x.mul(sin(turn))));
 const lift = kick.mul(LITTER.lift).mul(sin(uTime.mul(5).add(seed.x.mul(30))).mul(0.15).add(0.9));
 const flown = push.xy.mul(mix(0.3, 1.1, seed.y));
 const material = lambert({ side: THREE.DoubleSide, vertexColors: false });
 material.positionNode = turned.add(home).add(vec3(flown.x, lift, flown.y));
 material.colorNode = attribute("tint", "vec3");
 return material;
}

// [sonido: hojas secas al andar] mientras no llegue uno propio, suena bajito el roce del trigo, que ya tiene licencia
const RUSTLE = { file: "sounds/cosmic/trigo.mp3", loop: [0.25, 2.85] };
const onLeaves = () => {
 const { x, z } = player.position;
 return player.grounded && living.surface(x, z) !== "water" && isGrassy(x, z) ? Math.min(1, Math.hypot(player.velocity.x, player.velocity.z) / 4) : 0;
};

export default function Autumn({ quality }) {
 const count = Math.max(500, amount(LITTER.count, quality));
 const geometry = useMemo(() => createLitter(count), [count]);
 const material = useMemo(createLitterMaterial, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return (
  <>
   <mesh name="hojarasca" geometry={geometry} material={material} frustumCulled={false} receiveShadow />
   <Ambient name="hojas secas" file={RUSTLE.file} loop={RUSTLE.loop} volume={0.1} level={onLeaves} />
  </>
 );
}
