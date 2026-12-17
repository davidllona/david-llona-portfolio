import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import { attribute, diffuseColor, mix, vec3 } from "three/tsl";
import { CIRCUIT } from "../../../content/circuito";
import { Instances } from "../../../experience/Instances";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { lambert } from "../../../experience/materials";
import { emit, player } from "../../../experience/state";
import { nameplate } from "../canvas";
import { ahead, circuitWalls, fenceRuns, ground } from "../layout";
import { growing, night } from "../materials";
import { preloadLabModel, useLabModel } from "../useLabModel";
import { FLOOD, createBoundaryWalls, createFences, createFloodlight, createGarage, createTrackSurface, createTrackside, createTyre, createTyreWalls } from "./models";
import { LapBoard } from "./LapBoard";
import { SportsCar } from "./SportsCar";
import { CONE, HOME } from "./loose";
import { race } from "./state";
import { FLOODLIGHTS, GARAGE, RAILS, TYRE_WALLS } from "./track";

const Drive = lazy(() => import("./Drive"));
preloadLabModel("cono");

// Rapier solo se descarga al acercarse al garaje: desde el cohete quedan unos veinte metros
const LOAD_NEAR = 15;
const SIGN = { width: 4.4, height: 1.2 };
const PARKED = { position: [GARAGE.x, ground(GARAGE.x, GARAGE.z), GARAGE.z], turn: GARAGE.turn };
// La E sale a los dos lados de la puerta de atrás del garaje, que es por donde se llega andando
const DOOR = ahead(GARAGE, GARAGE.turn, -GARAGE.depth / 2);

// El asfalto apenas devuelve luz: los charcos de los focos se suman encima, más blancos que el color de la pista
function asphalt() {
 const material = lambert();
 const lit = attribute("lit", "float");
 material.emissiveNode = diffuseColor.rgb.mul(1.3).add(vec3(0.028, 0.026, 0.034)).mul(lit).mul(mix(0.25, 1, night));
 return material;
}

function useScenery() {
 const geometry = useMemo(
  () => ({
   track: createTrackSurface(),
   walls: createBoundaryWalls(circuitWalls(), ground),
   fences: createFences(fenceRuns(), ground),
   rails: createBoundaryWalls(RAILS.map((run) => run.map((p) => [p.x, p.z])), ground, { tall: 0.7, thick: 0.3 }),
   tyreWalls: createTyreWalls(TYRE_WALLS, ground),
   trackside: createTrackside(ground),
   flood: createFloodlight(),
   garage: createGarage(GARAGE),
   tyre: createTyre(),
  }),
  [],
 );
 const material = useMemo(() => ({ track: asphalt(), neon: growing({ gain: 2.2 }), garage: growing({ gain: 2.2, cut: true }), plain: lambert() }), []);
 const sign = useMemo(() => {
  const plate = nameplate(CIRCUIT.sign, { color: "#ffe0f4", glow: "#ff4fb0", ratio: SIGN.width / SIGN.height });
  return { ...plate, material: new THREE.MeshBasicMaterial({ map: plate.texture, toneMapped: false }) };
 }, []);
 useEffect(() => {
  const lights = FLOODLIGHTS.map((one) => addWarmSource({ x: one.x + Math.sin(one.toward) * 2, y: ground(one.x, one.z) + FLOOD.height - 0.4, z: one.z + Math.cos(one.toward) * 2, color: "#dfe8ff", power: 0.7, reach: 14, flicker: 0.01 }));
  return () => {
   lights.forEach((stop) => stop());
   [...Object.values(geometry), ...Object.values(material), sign.texture, sign.material].forEach((one) => one.dispose());
  };
 }, [geometry, material, sign]);
 return { geometry, material, sign };
}

const helper = new THREE.Object3D();
function placeHome(mesh, list, scale = 1) {
 list.forEach((one, i) => {
  helper.position.set(one.x, one.y, one.z);
  helper.rotation.set(0, one.turn, 0);
  helper.scale.setScalar(scale);
  helper.updateMatrix();
  mesh.setMatrixAt(i, helper.matrix);
 });
 mesh.instanceMatrix.needsUpdate = true;
 mesh.computeBoundingSphere();
}

function Loose({ tyre, material }) {
 const cone = useLabModel("cono", { lit: 0 });
 const coneScale = useMemo(() => {
  cone.computeBoundingBox();
  return CONE.height / (cone.boundingBox.max.y - cone.boundingBox.min.y);
 }, [cone]);
 const stack = useMemo(() => mergeGeometries([0, 1, 2].map((level) => tyre.clone().translate(0, level * 0.27, 0))), [tyre]);
 const stacks = useRef(null), cones = useRef(null);
 useLayoutEffect(() => {
  placeHome(stacks.current, HOME.stacks);
  placeHome(cones.current, HOME.cones, coneScale);
  race.loose = { stacks: stacks.current, cones: cones.current, coneScale };
  return () => {
   race.loose = null;
  };
 }, [coneScale]);
 useEffect(() => () => stack.dispose(), [stack]);
 return (
  <>
   <instancedMesh ref={stacks} name="pilas de neumáticos" args={[stack, material, HOME.stacks.length]} castShadow frustumCulled={false} />
   <instancedMesh ref={cones} name="conos" args={[cone, material, HOME.cones.length]} castShadow frustumCulled={false} />
  </>
 );
}

function Entrance() {
 useInteractable({
  position: DOOR,
  radius: 1.6,
  height: 2.4,
  hint: CIRCUIT.hint,
  enabled: () => Boolean(race.enter) && !race.driving,
  action: () => race.enter?.(),
 });
 return null;
}

export function Circuit() {
 const { geometry, material, sign } = useScenery();
 const [near, setNear] = useState(false);
 const car = useRef(null);
 const floods = useMemo(() => FLOODLIGHTS.map((one) => ({ position: [one.x, ground(one.x, one.z), one.z], rotation: [0, one.toward, 0] })), []);
 useFrame(() => {
  if (!near && Math.hypot(player.position.x - GARAGE.x, player.position.z - GARAGE.z) < LOAD_NEAR) setNear(true);
  if (race.driving || !car.current) return;
  car.current.position.set(...PARKED.position);
  car.current.rotation.set(0, PARKED.turn, 0);
 });
 const onCar = (group) => {
  if (car.current === group) return;
  car.current = group;
  race.car = group;
  emit("circuit", { type: "car" });
 };
 return (
  <group name="circuito">
   <mesh name="pista" geometry={geometry.track} material={material.track} receiveShadow />
   <mesh name="muro del circuito" geometry={geometry.walls} material={material.neon} receiveShadow />
   <mesh name="vallas de la recta" geometry={geometry.fences} material={material.neon} />
   <mesh name="guardarraíles" geometry={geometry.rails} material={material.neon} receiveShadow />
   <mesh name="muros de neumáticos" geometry={geometry.tyreWalls} material={material.plain} receiveShadow />
   <mesh name="balizas, flechas, farolas y pórticos" geometry={geometry.trackside} material={material.neon} />
   <Instances name="torres de luz" geometry={geometry.flood} material={material.neon} items={floods} />
   <group name="garaje" position={PARKED.position} rotation-y={GARAGE.turn}>
    <mesh geometry={geometry.garage} material={material.garage} receiveShadow castShadow />
    {[-1, 1].map((face) => (
     <mesh key={face} name="rótulo del circuito" material={sign.material} position={[0, GARAGE.height + 0.85, face * 0.05]} rotation-y={face < 0 ? Math.PI : 0}>
      <planeGeometry args={[SIGN.width, SIGN.height]} />
     </mesh>
    ))}
   </group>
   <SportsCar onReady={onCar} />
   <Loose tyre={geometry.tyre} material={material.plain} />
   <Entrance />
   <LapBoard material={material.neon} />
   {near && (
    <Suspense fallback={null}>
     <Drive />
    </Suspense>
   )}
  </group>
 );
}
