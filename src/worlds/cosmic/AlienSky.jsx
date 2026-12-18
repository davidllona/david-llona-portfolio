import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { cameraPosition, densityFogFactor, float, hash, mix, output, positionLocal, positionWorld, reference, renderGroup, smoothstep, step, texture, vec2, vec3, vec4 } from "three/tsl";
import { noiseTexture } from "../../experience/environment/noise";
import { celestial } from "../../experience/intro/skyModels";
import { unlit } from "../../experience/materials";
import { rig } from "../../experience/state";
import { createGlowTexture } from "../../experience/textures";
import { sunDirection, uniforms } from "../../experience/theme";
import { night } from "./materials";
import { createRingedPlanet } from "./models";

const FLAT = { flat: true };
const FAR = 2700;
const PLANET_AT = new THREE.Vector3(-0.24, 0.27, -0.93).normalize();
const PLANET_RADIUS = 250;
const SECOND_SUN = new THREE.Vector3(0.52, 0.2, -0.83).normalize();
const LIGHT = [0.5, 0.55, 0.4];

const MIST_TOP = 0.7;
// La bruma va pegada al suelo: menta y fina al amanecer; de noche violeta, para que las zonas sin luz sigan oscuras
function createFog(scene) {
 const tint = reference("color", "color", scene.fog).setGroup(renderGroup);
 const density = reference("density", "float", scene.fog).setGroup(renderGroup);
 const { uTime, uSpace } = uniforms;
 const drift = vec2(uTime.mul(0.007), uTime.mul(0.004));
 const banks = texture(noiseTexture, positionWorld.xz.mul(0.024).add(drift)).r.add(texture(noiseTexture, positionWorld.xz.mul(0.06).sub(drift.mul(1.5))).g.mul(0.5));
 const top = float(MIST_TOP).add(banks.sub(0.75).mul(2.2));
 const depth = top.sub(positionWorld.y).max(0);
 const through = depth.mul(positionWorld.distance(cameraPosition)).div(cameraPosition.y.sub(positionWorld.y).max(0.7));
 const low = through.mul(-0.045).exp().oneMinus().mul(mix(float(0.12), float(0.45), night)).mul(uSpace.oneMinus());
 const mist = mix(vec3(0.56, 0.94, 0.84), vec3(0.09, 0.06, 0.17), night);
 return vec4(mix(mix(output.rgb, mist, low), tint, densityFogFactor(density)), output.a);
}

// Cielo de noche: casi negro, con nebulosa, estrellas y un brillo rosa a un lado del horizonte y cian al otro
function createNightDome() {
 const material = unlit({ transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.BackSide, blending: THREE.AdditiveBlending });
 const towards = positionLocal.normalize(), up = towards.y.max(0);
 const band = towards.y.abs().oneMinus().pow(7);
 const glow = mix(vec3(1.0, 0.16, 0.55), vec3(0.05, 0.75, 0.95), smoothstep(0.2, 0.8, towards.x.mul(0.5).add(0.5))).mul(band).mul(0.55);
 const sweep = towards.xz.div(up.add(0.35));
 const cloud = smoothstep(0.22, 0.62, texture(noiseTexture, sweep.mul(0.32).add(vec2(0.2, 0.7))).r.mul(texture(noiseTexture, sweep.mul(0.9).sub(vec2(0.4, 0.1))).g));
 const nebula = mix(vec3(0.35, 0.06, 0.42), vec3(0.06, 0.2, 0.45), texture(noiseTexture, sweep.mul(0.2)).b).mul(cloud).mul(smoothstep(0.05, 0.5, up)).mul(0.5);
 const cell = towards.mul(240).floor();
 const star = step(0.9975, hash(cell.x.add(cell.y.mul(57)).add(cell.z.mul(113)))).mul(smoothstep(0.02, 0.2, up));
 material.colorNode = glow.add(nebula).add(vec3(star));
 material.opacityNode = night.mul(uniforms.uSpace.oneMinus());
 material.userData.flat = true;
 return material;
}

export function AlienSky() {
 const scene = useThree((state) => state.scene);
 const planet = useRef(null);
 const suns = useRef([]);
 const halos = useRef([]);
 const models = useMemo(() => {
  const made = createRingedPlanet();
  made.body.computeVertexNormals();
  return made;
 }, []);
 const glow = useMemo(() => createGlowTexture(), []);
 const dome = useMemo(() => ({ shape: new THREE.SphereGeometry(1, 32, 16), material: createNightDome() }), []);
 const nightSky = useRef(null);
 const material = useMemo(() => {
  const body = celestial(LIGHT, { ambient: 0.5, strength: 0.75 });
  const rings = celestial(LIGHT, { ambient: 0.75, strength: 0.4 });
  for (const one of [body, rings]) {
   one.userData.flat = true;
   one.depthWrite = false;
  }
  rings.side = THREE.DoubleSide;
  return { body, rings };
 }, []);
 useEffect(() => {
  scene.fogNode = createFog(scene);
  return () => {
   scene.fogNode = null;
   models.body.dispose();
   models.rings.dispose();
   glow.dispose();
   material.body.dispose();
   material.rings.dispose();
   dome.shape.dispose();
   dome.material.dispose();
  };
 }, [scene, models, glow, material, dome]);
 useFrame(({ camera }) => {
  const seen = Math.min(1, Math.max(0, (0.85 - rig.space) / 0.3));
  const day = 1 - night.value;
  nightSky.current.visible = night.value > 0.01;
  nightSky.current.position.copy(camera.position);
  planet.current.visible = seen > 0.01;
  planet.current.position.copy(camera.position).addScaledVector(PLANET_AT, FAR);
  material.body.opacity = material.rings.opacity = seen;
  [sunDirection, SECOND_SUN].forEach((towards, i) => {
   const sun = suns.current[i], halo = halos.current[i];
   sun.visible = halo.visible = seen * day > 0.01;
   sun.position.copy(camera.position).addScaledVector(towards, FAR);
   halo.position.copy(sun.position);
   sun.quaternion.copy(camera.quaternion);
   halo.quaternion.copy(camera.quaternion);
   sun.material.opacity = seen * day;
   halo.material.opacity = (i ? 0.5 : 0.6) * seen * day;
  });
  if (import.meta.env.DEV) window.__world.ringed = planet.current;
 });
 return (
  <>
   <mesh ref={nightSky} name="cielo de noche" geometry={dome.shape} material={dome.material} scale={FAR * 0.9} renderOrder={-10} frustumCulled={false} />
   <group ref={planet} name="planeta con anillos" scale={PLANET_RADIUS} rotation={[0.42, 0.3, -0.32]} renderOrder={-8}>
    <mesh geometry={models.body} material={material.body} frustumCulled={false} renderOrder={-8} />
    <mesh geometry={models.rings} material={material.rings} frustumCulled={false} renderOrder={-7} />
   </group>
   {[
    { size: 150, tint: [2.6, 2.3, 1.5], halo: "#fff0b8", wide: 1100 },
    { size: 62, tint: [1.5, 2.5, 2.3], halo: "#8ff5e6", wide: 520 },
   ].map((sun, i) => (
    <group key={i}>
     <mesh ref={(node) => (halos.current[i] = node)} scale={sun.wide} renderOrder={-9} frustumCulled={false}>
      <planeGeometry />
      <meshBasicMaterial map={glow} color={sun.halo} transparent depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={FLAT} />
     </mesh>
     <mesh ref={(node) => (suns.current[i] = node)} name={i ? "segundo sol" : "sol"} scale={sun.size} renderOrder={-8} frustumCulled={false}>
      <circleGeometry args={[1, 24]} />
      <meshBasicMaterial color={new THREE.Color(...sun.tint)} transparent toneMapped={false} fog={false} depthWrite={false} userData={FLAT} />
     </mesh>
    </group>
   ))}
  </>
 );
}
