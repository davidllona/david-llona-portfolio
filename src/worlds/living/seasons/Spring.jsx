import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { attribute, cos, mix, positionLocal, sin, vec3 } from "three/tsl";
import { amount } from "../../../experience/effects/billboards";
import { unlit } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { randomFrom } from "../../../kit/geometry";
import { tintLawn } from "../groundColor";
import { GARDEN, SCATTER, groundHeight, looseFlowers } from "../layout";
import { FALL } from "../life/fall";
import { relight } from "./look";

tintLawn(0.012, 0.13, 0.012);
relight({ day: { hemiSky: "#e6f2ff", hemiGround: "#8cbc66", sun: "#ffe8c4", skyTop: "#62b0ee" } });
Object.assign(FALL.crowns.cherry, { share: 8 });
Object.assign(FALL, { count: 1100, calm: 0.62 });
const LOOSE = ["daisy", "daisyPink", "bluebell", "daisy", "tulipYellow"];
looseFlowers(110).forEach((spot, i) => SCATTER.flowersByKind[LOOSE[i % LOOSE.length]].push({ ...spot, y: spot.y - 0.02 }));

const PETALS = ["#ffd3e4", "#ffe6f0", "#ffb6d2"];

function createPetals(count) {
 const { x, z, rx, rz, depth } = GARDEN.pond;
 const random = randomFrom(0.77), color = new THREE.Color();
 const home = [], seed = [], tint = [];
 for (let i = 0; i < count; i++) {
  const angle = random() * Math.PI * 2, reach = Math.sqrt(random()) * 0.86;
  home.push(x + Math.cos(angle) * reach * rx, groundHeight(x, z) + depth + 0.012 + random() * 0.006, z + Math.sin(angle) * reach * rz);
  seed.push(random(), random(), random());
  tint.push(...color.set(PETALS[Math.floor(random() * PETALS.length)]).toArray());
 }
 const shape = new THREE.Shape();
 shape.moveTo(-0.5, 0);
 shape.quadraticCurveTo(-0.15, 0.42, 0.42, 0.16);
 shape.lineTo(0.32, 0);
 shape.lineTo(0.42, -0.16);
 shape.quadraticCurveTo(-0.15, -0.42, -0.5, 0);
 const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.ShapeGeometry(shape, 4).rotateX(-Math.PI / 2));
 for (const [name, values] of [["home", home], ["seed", seed], ["tint", tint]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), 3));
 geometry.instanceCount = count;
 return geometry;
}

function createPetalMaterial() {
 const { uTime, uNight } = uniforms;
 const home = attribute("home", "vec3"), seed = attribute("seed", "vec3");
 const turn = uTime.mul(seed.x.sub(0.5).mul(0.24)).add(seed.y.mul(6.28));
 const size = mix(0.1, 0.17, seed.z), p = positionLocal.mul(size);
 const drift = vec3(sin(uTime.mul(0.09).add(seed.y.mul(20))).mul(0.32), sin(uTime.mul(1.1).add(seed.x.mul(30))).mul(0.004), cos(uTime.mul(0.07).add(seed.x.mul(20))).mul(0.26));
 const material = unlit({ side: THREE.DoubleSide });
 material.positionNode = vec3(p.x.mul(cos(turn)).add(p.z.mul(sin(turn))), p.y, p.z.mul(cos(turn)).sub(p.x.mul(sin(turn)))).add(home).add(drift);
 material.colorNode = attribute("tint", "vec3").mul(mix(1, 0.42, uNight));
 return material;
}

export default function Spring({ quality }) {
 const count = Math.max(60, amount(170, quality));
 const geometry = useMemo(() => createPetals(count), [count]);
 const material = useMemo(createPetalMaterial, []);
 useEffect(
  () => () => {
   geometry.dispose();
   material.dispose();
  },
  [geometry, material],
 );
 return <mesh name="pétalos en el estanque" geometry={geometry} material={material} frustumCulled={false} />;
}
