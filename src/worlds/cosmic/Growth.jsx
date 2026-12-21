import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { uCurve } from "../../experience/environment/bend";
import { Instances } from "../../experience/Instances";
import { rig } from "../../experience/state";
import { stretch } from "./globe";
import { FAR, LIQUID_LEVEL, PALMS, PLANTS, SPROUTS, STUDS, ground } from "./layout";
import { FLORA } from "./flora";
import { floating, glassy, growing } from "./materials";
import { createDome, createFloater, createPalm, createStud, createTubePlant } from "./models";

const seat = (list, { sink = 0, turned = true, size = 1 } = {}) =>
 list.map((one) => ({
  position: [one.x, ground(one.x, one.z) - sink * one.scale + (one.lift ?? 0), one.z],
  rotation: [0, turned ? one.turn : 0, 0],
  scale: one.scale * size,
  color: one.tint ? new THREE.Color(one.tint) : undefined,
 }));

const helper = { matrix: new THREE.Matrix4(), turn: new THREE.Matrix4(), wide: new THREE.Matrix4(), size: new THREE.Vector3(), color: new THREE.Color() };
function Beyond({ layers }) {
 const meshes = useRef([]);
 const state = useRef({ curve: -1, flying: null });
 useEffect(() => {
  layers.forEach((layer, i) => {
   if (!layer.colored) return;
   layer.items.forEach((one, k) => meshes.current[i].setColorAt(k, helper.color.set(one.tint)));
   meshes.current[i].instanceColor.needsUpdate = true;
  });
  if (import.meta.env.DEV) window.__world.beyond = { layers, meshes: meshes.current };
 }, [layers]);
 useFrame(() => {
  const flying = rig.space > 0.004 || rig.bend > 0, curve = uCurve.value;
  if (curve !== state.current.curve) {
   state.current.curve = curve;
   layers.forEach((layer, i) => {
    layer.items.forEach((one, k) => {
     const across = Math.atan2(-one.x / one.d, -one.z / one.d);
     helper.matrix.makeTranslation(one.x, Math.max(one.y, LIQUID_LEVEL) + (one.lift ?? 0) - (layer.sink ?? 0), one.z);
     helper.matrix.multiply(helper.turn.makeRotationY(across)).multiply(helper.wide.makeScale(stretch(one.d, curve), 1, 1)).multiply(helper.turn.makeRotationY(one.turn - across));
     helper.matrix.scale(helper.size.setScalar(one.scale * (layer.size ?? 1)));
     meshes.current[i].setMatrixAt(k, helper.matrix);
    });
    meshes.current[i].instanceMatrix.needsUpdate = true;
   });
  }
  if (flying !== state.current.flying) {
   state.current.flying = flying;
   layers.forEach((layer, i) => {
    const count = flying ? layer.items.length : layer.near;
    meshes.current[i].count = Math.max(count, 1);
    meshes.current[i].visible = count > 0;
   });
  }
 });
 return layers.map((layer, i) => <instancedMesh key={layer.name} ref={(mesh) => (meshes.current[i] = mesh)} name={layer.name} args={[layer.geometry, layer.material, layer.items.length]} frustumCulled={false} renderOrder={layer.order ?? 0} />);
}

export function Growth() {
 const models = useMemo(() => ({ plant: createTubePlant(), sprout: createTubePlant(3, 0.7, 0.17), palm: createPalm(), stud: createStud(), floater: createFloater(), dome: createDome() }), []);
 const material = useMemo(
  () => ({
   plant: growing({ gain: 1.6, sway: 0.25, cut: true, side: FLORA.open ? THREE.DoubleSide : THREE.FrontSide }),
   sprout: growing({ gain: 1.5, sway: 0.35, sprout: true, side: FLORA.open ? THREE.DoubleSide : THREE.FrontSide }),
   palm: growing({ gain: 1.3, sway: 0.12, cut: true }),
   stud: growing({ gain: 2.2 }),
   floater: floating(),
   far: growing({ gain: 1.2 }),
   glass: glassy("#9ff5ee", { body: 0.16, rim: 0.6 }),
  }),
  [],
 );
 useEffect(
  () => () => {
   const { dome, ...rest } = models;
   [...Object.values(rest), dome.base, dome.glass].forEach((one) => one.dispose());
   Object.values(material).forEach((one) => one.dispose());
  },
  [models, material],
 );
 const items = useMemo(
  () => ({
   plants: seat(PLANTS, { sink: 0.03 }),
   sprouts: seat(SPROUTS, { sink: 0.02 }),
   palms: seat(PALMS.map((one) => ({ tint: "#ffffff", ...one })), { sink: 0.05 }),
   studs: STUDS.map((one) => ({ position: [one.x, ground(one.x, one.z) - 0.02, one.z], rotation: [0, 0, 0], scale: 1, color: new THREE.Color("#7ff6ff") })),
  }),
  [],
 );
 const layers = useMemo(
  () => [
   { name: "planta tubular lejana", geometry: models.plant, material: material.far, ...FAR.plants, colored: true, size: 1.2 },
   { name: "palmera lejana", geometry: models.palm, material: material.far, ...FAR.palms, sink: 0.1 },
   { name: "roca que flota lejana", geometry: models.floater, material: material.floater, ...FAR.floaters },
   { name: "cúpula lejana", geometry: models.dome.base, material: material.far, ...FAR.domes, sink: 0.1 },
   { name: "cristal de la cúpula lejana", geometry: models.dome.glass, material: material.glass, ...FAR.domes, sink: 0.1, order: 4 },
  ],
  [models, material],
 );
 return (
  <>
   <Instances name="planta tubular" rests={0} geometry={models.plant} material={material.plant} items={items.plants} colored castShadow />
   <Instances name="brote tubular" rests={0} geometry={models.sprout} material={material.sprout} items={items.sprouts} colored />
   <Instances name="palmera alienígena" rests={0} geometry={models.palm} material={material.palm} items={items.palms} colored castShadow />
   <Instances name="baliza del camino" rests={0} geometry={models.stud} material={material.stud} items={items.studs} colored />
   <Beyond layers={layers} />
  </>
 );
}
