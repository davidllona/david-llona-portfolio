import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { attribute, diffuseColor, float, hash, instanceIndex, positionLocal, sin, uniform, uv, vec3 } from "three/tsl";
import { Instances } from "../../../experience/Instances";
import { lambert, unlit } from "../../../experience/materials";
import { uniforms } from "../../../experience/theme";
import { randomFrom } from "../../living/kit/geometry";
import { paintedTexture } from "../canvas";
import { ground } from "../layout";
import { growing } from "../materials";
import { createPalm } from "../models";
import { ATLAS, PALMS, ROCKS, SEARCH, SEARCHLIGHTS, SIGNS, STANDS, createArches, createBeam, createFan, createRock, createSearchlight, createSignFaces, createSignFrame, createStand, paintWords, standSeats } from "./outfield";
import { rig } from "../../../experience/state";
import { race } from "./state";

const FAN_COLORS = ["#8fe36a", "#62f6e6", "#c99bff", "#ff8fd0", "#ffd84a", "#7fd0ff"];
const ROCK_TINTS = ["#ffffff", "#d9c8ff", "#ffc8e8"];
const BEAM_COLOR = "#e8f0ff";
// Las gradas saltan mientras hay carrera y se mecen el resto del tiempo
const cheer = uniform(0.25);

function cheering() {
 const material = lambert();
 const seed = hash(instanceIndex);
 const hop = sin(uniforms.uTime.mul(seed.mul(5).add(6)).add(seed.mul(40))).abs().mul(cheer).mul(0.22);
 material.positionNode = positionLocal.add(vec3(0, hop, 0));
 material.emissiveNode = diffuseColor.rgb.mul(attribute("lit", "float")).mul(1.4);
 return material;
}

function beamLook() {
 const material = unlit({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, color: new THREE.Color(BEAM_COLOR) });
 material.opacityNode = float(1).sub(uv().y).pow(1.6).mul(0.16);
 material.fog = false;
 return material;
}

const flat = (list, extra = {}) => list.map((one) => ({ position: [one.x, ground(one.x, one.z) - 0.05, one.z], rotation: [0, one.turn, 0], scale: 1, ...extra }));

export function Scenery() {
 const models = useMemo(() => ({ stand: createStand(), fan: createFan(), rock: createRock(), palm: createPalm(), frame: createSignFrame(), faces: createSignFaces(SIGNS), light: createSearchlight(), beam: createBeam(), arches: createArches() }), []);
 const words = useMemo(() => paintedTexture(ATLAS.columns * ATLAS.cell[0], ATLAS.rows * ATLAS.cell[1], paintWords), []);
 const material = useMemo(
  () => ({
   neon: growing({ gain: 2 }),
   palm: growing({ gain: 1.3, sway: 0.12 }),
   rock: lambert(),
   fan: cheering(),
   words: new THREE.MeshBasicMaterial({ map: words.texture, toneMapped: false }),
   beam: beamLook(),
  }),
  [words],
 );
 const items = useMemo(() => {
  const random = randomFrom(0.83);
  return {
   stands: flat(STANDS),
   fans: STANDS.flatMap((stand) => standSeats(stand, random)).map((one, i) => ({ position: [one.x, one.y, one.z], rotation: [0, one.turn, 0], scale: one.scale, color: FAN_COLORS[i % FAN_COLORS.length] })),
   rocks: ROCKS.map((one) => ({ position: [one.x, ground(one.x, one.z) - 0.25 * one.scale, one.z], rotation: [0, one.turn, 0], scale: one.scale, color: ROCK_TINTS[Math.floor(one.tint * ROCK_TINTS.length)] })),
   palms: PALMS.map((one, i) => ({ position: [one.x, ground(one.x, one.z) - 0.1, one.z], rotation: [0, one.turn + i, 0], scale: 0.9 + (i % 3) * 0.15 })),
   signs: flat(SIGNS),
   lights: flat(SEARCHLIGHTS),
  };
 }, []);
 useEffect(
  () => () => {
   [...Object.values(models), ...Object.values(material), words.texture].forEach((one) => one.dispose());
  },
  [models, material, words],
 );

 const beams = useRef(null);
 const helper = useMemo(() => new THREE.Object3D(), []);
 useFrame((state) => {
  cheer.value = race.driving && race.hud.stage === "racing" ? 1 : 0.25;
  const mesh = beams.current;
  if (!mesh) return;
  // Desde la órbita los haces saldrían del planeta al espacio
  mesh.visible = rig.space < 0.01 && rig.bend === 0;
  if (!mesh.visible) return;
  const time = state.clock.elapsedTime;
  SEARCHLIGHTS.forEach((one, i) => {
   helper.position.set(one.x, ground(one.x, one.z) + SEARCH.height + 0.7, one.z);
   helper.rotation.set(0.35 + Math.sin(time * 0.31 + i) * 0.2, time * 0.22 + i * 1.7, 0, "YXZ");
   helper.updateMatrix();
   mesh.setMatrixAt(i, helper.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
 });

 return (
  <group name="decorado del circuito">
   <Instances name="gradas" geometry={models.stand} material={material.neon} items={items.stands} receiveShadow />
   <Instances name="aliens de las gradas" geometry={models.fan} material={material.fan} items={items.fans} colored />
   <Instances name="rocas del circuito" geometry={models.rock} material={material.rock} items={items.rocks} colored />
   <Instances name="palmeras del circuito" geometry={models.palm} material={material.palm} items={items.palms} />
   <Instances name="carteles de neón" geometry={models.frame} material={material.neon} items={items.signs} />
   <mesh name="letreros de los carteles" geometry={models.faces} material={material.words} />
   <Instances name="focos del circuito" geometry={models.light} material={material.neon} items={items.lights} />
   <instancedMesh ref={beams} name="haces de los focos" args={[models.beam, material.beam, SEARCHLIGHTS.length]} frustumCulled={false} renderOrder={3} />
   <mesh name="arcos de neón" geometry={models.arches} material={material.neon} />
  </group>
 );
}
