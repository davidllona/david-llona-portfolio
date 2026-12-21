import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { abs, attribute, cos, fract, mix, positionGeometry, sin, smoothstep, uv, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { Ambient } from "../../../audio/Ambient";
import { bendWorld } from "../../../experience/environment/bend";
import { amount, billboards, useCameraBasis } from "../../../experience/effects/billboards";
import { windStrength } from "../../../experience/environment/wind";
import { uniforms } from "../../../experience/theme";
import { BIG_TREES, FERNS, height } from "../layout";
import { mist } from "../mist";

const MIST = 0.78;
const WHIRL = { every: 9, wander: 2.4, tall: 2.7, leaves: 26 };
const TONES = ["#c26a34", "#d8903e", "#a84c3c", "#b07a38", "#cf9c48"];
const RUSTLE = { file: "sounds/cosmic/trigo.mp3", loop: [0.25, 2.85] };

// Remolinos: cada uno nace junto a un árbol o una mata, da unas vueltas creciendo y se deshace
function createWhirls(count) {
 const homes = [...BIG_TREES.map((one, i) => ({ x: one.x + Math.cos(i * 2.4) * 2.6, z: one.z + Math.sin(i * 2.4) * 2.6 })), ...FERNS.filter((_, i) => i % 9 === 0)];
 const origin = [], seed = [], tint = [], color = new THREE.Color();
 for (let i = 0; i < count; i++) {
  const whirl = Math.floor(i / WHIRL.leaves), home = homes[whirl % homes.length];
  origin.push(home.x, height(home.x, home.z), home.z);
  seed.push((i * 0.618) % 1, (i * 0.383) % 1, (whirl * 0.427) % 1);
  tint.push(...color.set(TONES[i % TONES.length]).multiplyScalar(0.75 + ((i * 0.29) % 1) * 0.4).toArray());
 }
 return billboards(count, [["origin", 3, origin], ["seed", 3, seed], ["tint", 3, tint]]);
}

function createMaterial(basis) {
 const { uTime } = uniforms;
 const origin = attribute("origin", "vec3"), seed = attribute("seed", "vec3");
 const cycle = uTime.div(mix(WHIRL.every, WHIRL.every * 1.6, seed.z)).add(seed.z.mul(7)), k = fract(cycle);
 const strength = sin(k.mul(Math.PI));
 const tall = seed.x.mul(strength).mul(WHIRL.tall);
 const angle = uTime.mul(mix(3.4, 1.7, seed.x)).add(seed.y.mul(6.28));
 const reach = tall.mul(0.42).add(0.25).add(seed.y.mul(0.35));
 const walk = vec3(sin(cycle.floor().mul(2.3).add(seed.z.mul(9))), 0, cos(cycle.floor().mul(1.9).add(seed.z.mul(5)))).mul(k.sub(0.5).mul(WHIRL.wander)).mul(windStrength.add(0.5));
 const centre = bendWorld(origin.add(walk).add(vec3(cos(angle).mul(reach), tall.add(0.05), sin(angle).mul(reach))));
 const flip = cos(uTime.mul(5).add(seed.y.mul(40)));
 const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
 material.userData.flat = true;
 const size = mix(0.18, 0.32, seed.y);
 material.positionNode = centre.add(basis.right.mul(positionGeometry.x.mul(flip).mul(size))).add(basis.up.mul(positionGeometry.y.mul(size).mul(0.68)));
 material.colorNode = attribute("tint", "vec3").mul(flip.abs().mul(0.4).add(0.6));
 material.opacityNode = smoothstep(0.52, 0.44, abs(uv().x.sub(0.5)).add(abs(uv().y.sub(0.5)))).mul(smoothstep(0, 0.12, k)).mul(smoothstep(1, 0.86, k));
 return material;
}

export default function Autumn({ quality }) {
 const basis = useCameraBasis();
 const count = amount(780, quality);
 const geometry = useMemo(() => createWhirls(count), [count]);
 const material = useMemo(() => createMaterial(basis), [basis]);
 useEffect(() => {
  const before = mist.level.value;
  mist.level.value = MIST;
  return () => {
   mist.level.value = before;
  };
 }, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return (
  <>
   {count > 0 && <mesh name="remolinos de hojas" geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />}
   <Ambient name="hojas al viento" file={RUSTLE.file} loop={RUSTLE.loop} volume={0.035} />
  </>
 );
}
