import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import { attribute, color, diffuseColor, mix, vec3 } from "three/tsl";
import { uniforms } from "../../../experience/theme";
import { CIRCUIT } from "../../../content/circuito";
import { Instances } from "../../../experience/Instances";
import { useInteractable } from "../../../experience/interact";
import { addWarmSource } from "../../../experience/lightSources";
import { withSeeThrough } from "../../../experience/environment/seeThrough";
import { lambert, unlit } from "../../../experience/materials";
import { emit, player, rig } from "../../../experience/state";
import { nameplate } from "../canvas";
import { circuitWalls, fenceRuns, ground } from "../layout";
import { growing, night } from "../materials";
import { FLOOD, createArrows, createBoundaryWalls, createFences, createFloodlight, createPit, createTrackSurface, createTrackside, createTunnel, createTurboPads, createTurntable, createTyre, createTyreWalls } from "./models";
import { createFlames, createLeap } from "./leap";
import { Scenery } from "./Scenery";
import { TimingTower } from "./TimingTower";
import { SportsCar } from "./SportsCar";
import { HOME } from "./loose";
import { race } from "./state";
import { FLOODLIGHTS, PIT, RAILS, TYRE_WALLS } from "./track";

const Drive = lazy(() => import("./Drive"));

// Rapier solo se descarga al acercarse al foso: desde el cohete quedan unos veinte metros
const LOAD_NEAR = 15;
const SIGN = { width: 4.4, height: 1.2 };
const FOREGROUND = [1, 4];
const BASE = ground(PIT.x, PIT.z);
// La plataforma da una vuelta cada medio minuto, con el coche encima
const SPIN = 0.2;
const TABLE = 0.08;
const DUSK = { day: "#7c3566", night: "#1d1030" };

// Muros, vallas y guardarraíles: se transparentan si tapan al astronauta y desde la órbita su neón casi se apaga, para que no crucen el planeta como un cinturón
function edging() {
 const material = growing({ gain: 2.2, cut: true });
 material.emissiveNode = material.emissiveNode.mul(uniforms.uSpace.oneMinus().mul(0.85).add(0.15));
 return material;
}

// Las flechas de las curvas se encienden una tras otra, en el sentido de la marcha
function running() {
 const material = lambert();
 const beat = attribute("phase", "float").div(-20).add(uniforms.uTime.mul(1.1)).fract().pow(3);
 material.emissiveNode = diffuseColor.rgb.mul(mix(0.16, beat.mul(1.6).add(0.75), attribute("lit", "float")));
 return material;
}

// El asfalto apenas devuelve luz: los charcos de los focos se suman encima, más blancos que el color de la pista.
// Desde la órbita se tiñe del rosa del suelo para que la recta y la meta no partan el planeta con una franja negra
function asphalt() {
 const material = lambert({ vertexColors: false });
 const lit = attribute("lit", "float");
 material.colorNode = mix(attribute("color", "vec3"), mix(color(DUSK.day), color(DUSK.night), night), uniforms.uSpace.mul(0.72));
 material.emissiveNode = diffuseColor.rgb.mul(1.3).add(vec3(0.028, 0.026, 0.034)).mul(lit).mul(mix(0.25, 1, night));
 return material;
}

function useScenery() {
 const geometry = useMemo(
  () => ({
   track: createTrackSurface(),
   walls: createBoundaryWalls(circuitWalls(), ground, { tall: 0.6, thick: 0.45 }),
   fences: createFences(fenceRuns(), ground),
   rails: createBoundaryWalls(RAILS.map((run) => run.map((p) => [p.x, p.z])), ground, { tall: 0.7, thick: 0.3 }),
   tyreWalls: createTyreWalls(TYRE_WALLS, ground),
   trackside: createTrackside(ground),
   arrows: createArrows(ground),
   flood: createFloodlight(),
   pit: createPit(PIT),
   turntable: createTurntable(PIT.radius),
   tunnel: createTunnel(),
   turbos: createTurboPads(),
   leap: createLeap(),
   tyre: createTyre(),
  }),
  [],
 );
 // El pórtico del foso abre hueco ante el astronauta; las torres de luz, altas y finas, no se pintan por delante de él
 const material = useMemo(() => ({ track: asphalt(), neon: growing({ gain: 2.2 }), pit: growing({ gain: 2.2, cut: { wide: true } }), flood: growing({ gain: 2.2, cut: { front: FOREGROUND } }), arrows: running(), edging: edging(), plain: lambert() }), []);
 const sign = useMemo(() => {
  const plate = nameplate(CIRCUIT.sign, { color: "#ffe0f4", glow: "#ff4fb0", ratio: SIGN.width / SIGN.height });
  return { ...plate, material: withSeeThrough(unlit({ map: plate.texture, toneMapped: false }), { whole: true, both: true }) };
 }, []);
 useEffect(() => {
  const lights = FLOODLIGHTS.map((one) => addWarmSource({ x: one.x + Math.sin(one.toward) * 2, y: ground(one.x, one.z) + FLOOD.height - 0.4, z: one.z + Math.cos(one.toward) * 2, color: "#dfe8ff", power: 0.7, reach: 14, flicker: 0.01 }));
  lights.push(addWarmSource({ x: PIT.x, y: BASE + PIT.roof - 0.3, z: PIT.z, color: "#e8ffd0", power: 0.6, reach: 7, flicker: 0 }));
  return () => {
   lights.forEach((stop) => stop());
   [...Object.values(geometry), ...Object.values(material), sign.texture, sign.material].forEach((one) => one.dispose());
  };
 }, [geometry, material, sign]);
 return { geometry, material, sign };
}

const helper = new THREE.Object3D();
function placeHome(mesh, list) {
 list.forEach((one, i) => {
  helper.position.set(one.x, one.y, one.z);
  helper.rotation.set(0, one.turn, 0);
  helper.scale.setScalar(1);
  helper.updateMatrix();
  mesh.setMatrixAt(i, helper.matrix);
 });
 mesh.instanceMatrix.needsUpdate = true;
 mesh.computeBoundingSphere();
}

function Loose({ tyre, material }) {
 const stack = useMemo(() => mergeGeometries([0, 1, 2].map((level) => tyre.clone().translate(0, level * 0.27, 0))), [tyre]);
 const stacks = useRef(null);
 useLayoutEffect(() => {
  placeHome(stacks.current, HOME.stacks);
  race.loose = { stacks: stacks.current };
  return () => {
   race.loose = null;
  };
 }, []);
 useEffect(() => () => stack.dispose(), [stack]);
 return <instancedMesh ref={stacks} name="pilas de neumáticos" args={[stack, material, HOME.stacks.length]} castShadow frustumCulled={false} />;
}

// Al coche se sube por cualquier lado de la plataforma
function Entrance() {
 useInteractable({
  position: PIT,
  radius: PIT.radius + 1.6,
  height: 2.4,
  hint: CIRCUIT.hint,
  enabled: () => Boolean(race.enter) && !race.driving,
  action: () => race.enter?.(),
 });
 return null;
}

// El aro de fuego del salto grande: arde siempre y se aviva cuando el coche lo cruza por el aire
function Flames() {
 const flames = useMemo(createFlames, []);
 useEffect(() => flames.dispose, [flames]);
 useFrame((_, delta) => {
  const wanted = race.driving && race.hoop ? 1 : 0;
  flames.blaze.value += (wanted - flames.blaze.value) * Math.min(1, delta * (wanted ? 9 : 1.6));
  flames.mesh.visible = rig.space < 0.5;
 });
 return <primitive object={flames.mesh} />;
}

export function Circuit() {
 const { geometry, material, sign } = useScenery();
 const [near, setNear] = useState(false);
 const car = useRef(null), table = useRef(null);
 const floods = useMemo(() => FLOODLIGHTS.map((one) => ({ position: [one.x, ground(one.x, one.z), one.z], rotation: [0, one.toward, 0] })), []);
 useFrame((_, delta) => {
  if (!near && Math.hypot(player.position.x - PIT.x, player.position.z - PIT.z) < LOAD_NEAR) setNear(true);
  if (table.current) table.current.rotation.y += SPIN * delta;
  if (race.driving || !car.current) return;
  car.current.position.set(PIT.x, BASE + TABLE, PIT.z);
  car.current.rotation.set(0, PIT.turn + (table.current?.rotation.y ?? 0), 0);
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
   <mesh name="muro del circuito" geometry={geometry.walls} material={material.edging} receiveShadow />
   <mesh name="vallas de la recta" geometry={geometry.fences} material={material.edging} />
   <mesh name="guardarraíles" geometry={geometry.rails} material={material.edging} receiveShadow />
   <mesh name="muros de neumáticos" geometry={geometry.tyreWalls} material={material.plain} receiveShadow />
   <mesh name="balizas, farolas y pórticos" geometry={geometry.trackside} material={material.neon} />
   <mesh name="flechas de las curvas" geometry={geometry.arrows} material={material.arrows} />
   <Instances name="torres de luz" geometry={geometry.flood} material={material.flood} items={floods} />
   <mesh name="túnel" geometry={geometry.tunnel} material={material.neon} receiveShadow />
   <mesh name="placas de turbo" geometry={geometry.turbos} material={material.neon} receiveShadow />
   <mesh name="rampa del salto y aro" geometry={geometry.leap} material={material.neon} />
   <Flames />
   <group name="foso" position={[PIT.x, BASE, PIT.z]} rotation-y={PIT.turn}>
    <mesh name="pórtico del foso" geometry={geometry.pit} material={material.pit} receiveShadow castShadow />
    <mesh ref={table} name="plataforma giratoria" geometry={geometry.turntable} material={material.neon} position-y={0.05} receiveShadow />
    {[-1, 1].map((face) => (
     <mesh key={face} name="rótulo del circuito" material={sign.material} position={[0, PIT.roof + 0.9, face * 0.03]} rotation-y={face < 0 ? Math.PI : 0}>
      <planeGeometry args={[SIGN.width, SIGN.height]} />
     </mesh>
    ))}
   </group>
   <SportsCar onReady={onCar} />
   <Loose tyre={geometry.tyre} material={material.plain} />
   <Entrance />
   <TimingTower material={material.neon} />
   <Scenery />
   {near && (
    <Suspense fallback={null}>
     <Drive />
    </Suspense>
   )}
  </group>
 );
}
