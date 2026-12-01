import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PLANET, uClosed, uCurve } from "./environment/bend";
import { trailAt, updateTrail } from "./environment/trail";
import { startGust, updateWind, windDebug } from "./environment/wind";
import { sceneLights } from "./lightSources";
import { WELCOME, player, rig, woody } from "./state";
import { current, sunDirection, updateTheme } from "./theme";

if (import.meta.env.DEV) window.__world.env = { ...windDebug, startGust, trailAt };

const SHADOW_REACH = 38;
const PLANET_SHADOW_REACH = 70;
const islet = { x: WELCOME.origin[0], y: WELCOME.origin[1], z: WELCOME.origin[2] };

export function Lights({ shadowMapSize }) {
 const hemisphere = useRef(sceneLights.hemisphere);
 const sun = useRef(sceneLights.sun);
 const scene = useThree((state) => state.scene);
 const woodyStep = useRef({ x: 0, z: 0 });
 const shadowTurn = useRef(0);

 useFrame(({ clock }, delta) => {
  updateTheme(Math.min(delta, 0.05), clock.elapsedTime);
  const dt = Math.min(delta, 0.05);
  updateWind(dt);
  const dog = woodyStep.current;
  const dogVx = dt > 0 ? (woody.position.x - dog.x) / dt : 0, dogVz = dt > 0 ? (woody.position.z - dog.z) / dt : 0;
  dog.x = woody.position.x;
  dog.z = woody.position.z;
  updateTrail(dt, [
   ...(player.hidden ? [] : [{ x: player.position.x, z: player.position.z, vx: player.velocity.x, vz: player.velocity.z, strength: player.grounded ? 1 : 0 }]),
   { x: woody.position.x, z: woody.position.z, vx: dogVx, vz: dogVz, strength: player.hidden ? 0 : 0.8 },
  ]);
  hemisphere.current.color.copy(current.hemiSky);
  hemisphere.current.groundColor.copy(current.hemiGround);
  hemisphere.current.intensity = current.hemiPower;
  sun.current.color.copy(current.sun);
  sun.current.intensity = current.sunPower;
  scene.background.copy(current.background);
  scene.fog.color.copy(current.fog);

  const welcome = rig.intro === 1;
  const focus = welcome ? islet : (rig.focus ?? player.position);
  uCurve.value = rig.bend / PLANET.radius;
  uClosed.value = Math.min(1, rig.bend / 0.3);
  const reach = SHADOW_REACH + (PLANET_SHADOW_REACH - SHADOW_REACH) * rig.bend;
  const lens = sun.current.shadow.camera;
  if (lens.right !== reach) {
   lens.left = lens.bottom = -reach;
   lens.right = lens.top = reach;
   lens.updateProjectionMatrix();
  }
  const texel = (reach * 2) / shadowMapSize;
  const x = Math.round((focus.x * (1 - rig.bend)) / texel) * texel;
  const z = Math.round((focus.z * (1 - rig.bend)) / texel) * texel;
  const y = welcome ? focus.y : 0;
  sun.current.position.set(x + sunDirection.x * 90, y + sunDirection.y * 90, z + sunDirection.z * 90);
  sun.current.shadow.intensity = current.shadow;
  sun.current.target.position.set(x, y, z);
  sun.current.target.updateMatrixWorld();
  const every = rig.space >= 1 ? 8 : rig.bend > 0 ? 3 : 1;
  const shadow = sun.current.shadow;
  shadow.autoUpdate = every === 1;
  if (every > 1 && (shadowTurn.current = (shadowTurn.current + 1) % every) === 0) shadow.needsUpdate = true;
 });

 return (
  <>
   <primitive object={sceneLights.hemisphere} />
   <primitive
    object={sceneLights.sun}
    castShadow
    shadow-mapSize={[shadowMapSize, shadowMapSize]}
    shadow-bias={-0.0008}
    shadow-normalBias={0.05}
    shadow-radius={2.6}
    shadow-camera-left={-SHADOW_REACH}
    shadow-camera-right={SHADOW_REACH}
    shadow-camera-top={SHADOW_REACH}
    shadow-camera-bottom={-SHADOW_REACH}
    shadow-camera-near={1}
    shadow-camera-far={220}
   />
  </>
 );
}
