import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SOFA_TEXT, TESSERACT_TEXT } from "../../../content/guinos";
import { dust } from "../../../experience/effects/pools";
import { useInteractable } from "../../../experience/interact";
import { ORBIT_VIEW, PLANET, emit, player, rig, ui, woody } from "../../../experience/state";
import { season } from "../../../game/season";
import { useAlien } from "../alien";
import { AWAY, POCKET, SOFA, TV, ahead, ground, pocket } from "../layout";
import { growing } from "../materials";
import { SOFA_SHAPE, TV_SHAPE, createBlanket, createHat, createPopcorn, createRemote, createRug, createSofa, createThrusters, createTvSet } from "./models";
import { aim, cut, fade, shot, wait } from "./shared";
import { createSnow } from "./snow";
import { useTv } from "./useTv";

const Tesseract = lazy(() => import("./Tesseract"));
const Elsewhere = lazy(() => import("./Elsewhere"));
const base = ground(SOFA.x, SOFA.z);
const DECK_KEY = "sofa-mazo";
const GAGS = ["palomitas", "canales", "vuelo", "pista", "casa", "nieve", "planeta", "teseracto"];
const SEAT = { player: new THREE.Vector3(0, 0, 0.42), woody: new THREE.Vector3(0.72, SOFA_SHAPE.seat, 0.05), alien: -0.72 };
// El plano fijo de salón: desde detrás de la tele, un poco a un lado y a la altura de los ojos, con el cielo detrás del sofá
const CAMERA = { ...ahead(SOFA, SOFA.turn, 4.3, -0.45), y: base + 1.05 };
const LOOK = { x: SOFA.x, y: base + 1.15, z: SOFA.z };
const FLIGHT = { rise: 1, lap: 2.6, land: 1, high: 4.2, wide: 5 };
// La vuelta se sigue desde más lejos para que el sofá no pase por encima de la cámara
const FLIGHT_CAMERA = { ...ahead(SOFA, SOFA.turn, 9.5, -2), y: base + 2.2 };
// Entre el sofá y la tele, para ver la pantalla mientras Woody cambia de canal
const COUCH_VIEW = { ...ahead(SOFA, SOFA.turn, 1.15, 0.45), y: base + 0.95 };
const SCREEN_AT = { x: TV.x, y: base + TV_SHAPE.screen.y, z: TV.z };
const ZOOM_OUT = { seconds: 3.6, hold: 0.6 };
const INSIDE = { distance: 0.62, music: 0.25 };
// Dónde se planta el sofá en cada rincón lejano y desde dónde se mira
const TRIPS = {
 pista: { place: "court", sofa: [0, 0, 0], from: [1.6, 1.5, 5.4], to: [0, 1.0, -1.2], stay: 3.2 },
 casa: { place: "house", sofa: [0, 0, 0], from: [1.3, 2.5, 6.4], to: [-0.4, 1.9, -3], stay: 3.4 },
 teseracto: { place: "pocket", sofa: [0, 0, POCKET.sofa], from: [1.2, 1.4, 2.6], to: [0, 0.9, POCKET.sofa], stay: 2.8 },
};
const point = new THREE.Vector3(), mark = new THREE.Vector3();

function shuffle(list) {
 const deck = [...list];
 for (let i = deck.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [deck[i], deck[j]] = [deck[j], deck[i]];
 }
 return deck;
}

// Ninguno se repite hasta haberlos visto todos; el teseracto va dos veces por mazo, nunca seguidas
function dealDeck(last) {
 for (;;) {
  const deck = shuffle([...GAGS, "teseracto"]);
  if (deck[0] !== last && deck.every((gag, i) => gag !== deck[i + 1])) return deck;
 }
}

function nextGag(last) {
 let deck = [];
 try {
  deck = JSON.parse(window.localStorage.getItem(DECK_KEY)) ?? [];
 } catch {
  deck = [];
 }
 if (!deck.length) deck = dealDeck(last);
 const [gag, ...rest] = deck;
 try {
  window.localStorage.setItem(DECK_KEY, JSON.stringify(rest));
 } catch {
 }
 return gag;
}

const smooth = (t) => {
 const k = Math.min(1, Math.max(0, t));
 return k * k * (3 - 2 * k);
};
const spot = (place) => (place === "pocket" ? POCKET : AWAY[place]);
const offset = (place, [x, y, z]) => ({ x: spot(place).x + x, y: spot(place).y + y, z: spot(place).z + z });

function createGalaxy() {
 const size = 1024, mid = size / 2;
 const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
 const ctx = canvas.getContext("2d");
 const core = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * 0.94);
 core.addColorStop(0, "rgba(255, 240, 210, 1)");
 core.addColorStop(0.2, "rgba(200, 150, 255, 0.45)");
 core.addColorStop(1, "rgba(0, 0, 0, 0)");
 ctx.fillStyle = core;
 ctx.fillRect(0, 0, size, size);
 for (let i = 0; i < 3000; i++) {
  const arm = i % 2, along = (i / 3000) * 3.2, spread = Math.sin(i * 12.9898) * 0.3;
  const angle = along * 2.2 + arm * Math.PI + spread, r = 40 + along * 136 + Math.sin(i * 78.233) * 14;
  ctx.fillStyle = `rgba(${200 + (i % 55)}, ${190 + (i % 40)}, 255, ${0.25 + (i % 7) / 10})`;
  ctx.beginPath();
  ctx.arc(mid + Math.cos(angle) * r, mid + Math.sin(angle) * r * 0.62, 1.2 + (i % 3) * 0.7, 0, Math.PI * 2);
  ctx.fill();
 }
 const texture = new THREE.CanvasTexture(canvas);
 texture.colorSpace = THREE.SRGBColorSpace;
 return texture;
}

function createParts() {
 return { sofa: createSofa(SOFA.width), tv: createTvSet(), rug: createRug(), thrusters: createThrusters(SOFA.width), galaxy: createGalaxy(), popcorn: createPopcorn(), remote: createRemote(), blanket: createBlanket(), hat: createHat(), snow: createSnow() };
}

export function Sofa() {
 const parts = useMemo(createParts, []);
 const material = useMemo(() => growing({ gain: 1.6, cut: true }), []);
 const screen = useTv(base);
 const alien = useAlien(0.32);
 const sofa = useRef(null);
 const props = { thrusters: useRef(null), popper: useRef(null), remote: useRef(null), snow: useRef(null), blanket: useRef(null), hat: useRef(null), galaxy: useRef(null) };
 const [away, setAway] = useState(null);
 const run = useRef({ busy: false, seated: false, riding: false, inside: false, offer: false, stay: false, last: null, forced: null, restore: null, flight: null });
 useEffect(
  () => () => {
   Object.values(parts).forEach((one) => (one.isMesh ? [one.geometry, one.material] : [one]).forEach((each) => each.dispose()));
   material.dispose();
   screen.dispose();
   run.current.restore?.();
   pocket.on = false;
  },
  [parts, material, screen],
 );

 const show = (name, visible) => (props[name].current.visible = visible);
 const home = () => {
  sofa.current.position.set(SOFA.x, base, SOFA.z);
  sofa.current.rotation.set(0, SOFA.turn, 0);
 };
 // Mueve algo cada fotograma durante unos segundos
 const animate = (seconds, step) =>
  new Promise((resolve) => {
   const start = performance.now();
   run.current.flight = (now, camera) => {
    const t = (now - start) / 1000;
    step(Math.min(t, seconds), camera);
    if (t < seconds) return;
    run.current.flight = null;
    resolve();
   };
  });

 const seatPlayer = () => {
  player.frozen = true;
  player.velocity.set(0, 0, 0);
  player.position.copy(sofa.current.localToWorld(point.copy(SEAT.player)));
  player.facing = sofa.current.rotation.y + Math.PI;
  player.pose = { name: "Astro_SofaIdle" };
  player.act?.("Astro_SofaSitDown", { fade: 0.15 });
  woody.pin = { ...sofa.current.localToWorld(point.copy(SEAT.woody)), facing: player.facing, clip: "Woody_SitIdle", sofa: true };
  run.current.riding = true;
  run.current.seated = true;
  screen.switchOn();
 };
 const release = () => {
  const s = run.current;
  Object.assign(s, { riding: false, seated: false });
  woody.pin = null;
  screen.switchOff();
  ["popper", "remote", "snow", "blanket", "hat"].forEach((name) => show(name, false));
  s.restore?.();
  s.restore = null;
  Object.assign(player, { frozen: false, pose: null });
 };
 const standUp = async () => {
  const s = run.current;
  if (s.busy) return;
  s.busy = true;
  player.pose = null;
  await (player.act?.("Astro_SofaStandUp", { fade: 0.15 }) ?? wait(0.5));
  player.position.copy(sofa.current.localToWorld(point.set(0, 0, 0.95)));
  release();
  s.busy = false;
 };
 const backHome = () => {
  home();
  cut(CAMERA, LOOK);
 };

 // Un salto con fundido a otro sitio: el sofá, con quien va sentado, aparece allí y luego vuelve
 const trip = async (gag, whileThere) => {
  const { place, sofa: at, from, to } = TRIPS[gag];
  const loading = place === "pocket" ? import("./Tesseract") : import("./Elsewhere");
  seatPlayer();
  setAway({ place, start: 0 });
  await Promise.all([loading, wait(1.2)]);
  await fade(1, 0.3);
  if (place === "pocket") pocket.on = true;
  sofa.current.position.copy(offset(place, at));
  sofa.current.rotation.set(0, 0, 0);
  cut(offset(place, from), offset(place, to));
  setAway({ place, start: performance.now() });
  await wait(0.15);
  await fade(0, 0.25);
  await whileThere();
  if (run.current.stay) return;
  await fade(1, 0.3);
  pocket.on = false;
  backHome();
  setAway(null);
  await wait(0.15);
  await fade(0, 0.3);
 };

 // Desde el teseracto se puede volver al sofá en cualquier momento
 const leaveTesseract = async () => {
  const s = run.current;
  if (!s.inside || s.busy) return;
  s.busy = true;
  await fade(1, 0.5);
  Object.assign(s, { inside: false, stay: false });
  pocket.on = false;
  setAway(null);
  home();
  player.pose = null;
  seatPlayer();
  rig.distance = 1;
  s.restore = shot(CAMERA, LOOK);
  rig.cut = true;
  emit("musica", { level: 1 });
  await wait(0.2);
  await fade(0, 0.6);
  s.busy = false;
 };
 const stayInside = async () => {
  const s = run.current;
  await fade(1, 0.4);
  Object.assign(s, { riding: false, seated: false, inside: true });
  screen.switchOff();
  s.restore?.();
  s.restore = null;
  player.position.copy(sofa.current.localToWorld(point.set(0, 0, 1.2)));
  player.facing = 0;
  Object.assign(player, { frozen: false, pose: null });
  rig.distance = INSIDE.distance;
  rig.cut = true;
  emit("musica", { level: INSIDE.music });
  await wait(0.2);
  await fade(0, 0.6);
 };

 const gags = {
  palomitas: async () => {
   show("popper", true);
   seatPlayer();
   await wait(0.9);
   emit("alien-habla", { x: SOFA.x, z: SOFA.z, count: 2 });
   await animate(3.6, (t) => {
    const bite = Math.max(0, Math.sin(t * 2.6 - 0.6));
    alien.arm.rotation.set(0.35 + bite * 1.1, 0, -0.35 * bite);
    alien.body.rotation.z = Math.sin(t * 1.4) * 0.03;
   });
   alien.arm.rotation.set(0, 0, 0);
  },
  canales: async () => {
   show("remote", true);
   seatPlayer();
   const images = await Promise.all([screen.channels(), wait(1.2)]).then(([loaded]) => loaded);
   aim(COUCH_VIEW, SCREEN_AT);
   for (const image of [...images, null]) {
    woody.pin = { ...woody.pin, clip: "Woody_PawGive", loop: false };
    emit("sound", { id: "ui-toggle", x: SOFA.x, z: SOFA.z });
    screen.tune(image);
    await wait(0.35);
    woody.pin = { ...woody.pin, clip: "Woody_SitIdle", loop: true };
    await wait(image ? 0.65 : 0.4);
   }
   show("remote", false);
   aim(CAMERA, LOOK);
  },
  vuelo: async () => {
   seatPlayer();
   await wait(1.2);
   show("thrusters", true);
   emit("sound", { id: "propulsor", x: SOFA.x, z: SOFA.z });
   await animate(FLIGHT.rise + FLIGHT.lap + FLIGHT.land, (t) => {
    const up = t < FLIGHT.rise ? smooth(t / FLIGHT.rise) : t < FLIGHT.rise + FLIGHT.lap ? 1 : 1 - smooth((t - FLIGHT.rise - FLIGHT.lap) / FLIGHT.land);
    const around = smooth((t - FLIGHT.rise * 0.5) / (FLIGHT.lap + FLIGHT.rise * 0.5)) * Math.PI * 2;
    const reach = Math.sin(around / 2) * FLIGHT.wide;
    sofa.current.position.set(SOFA.x + Math.sin(SOFA.turn + Math.PI / 2 + around) * reach * 0.6, base + up * FLIGHT.high + Math.sin(t * 7) * 0.05 * up, SOFA.z + Math.cos(SOFA.turn + Math.PI / 2 + around) * reach * 0.6 - Math.sin(around) * reach * 0.3);
    sofa.current.rotation.set(Math.sin(t * 5) * 0.05 * up, SOFA.turn + around, Math.sin(around) * 0.25);
    aim(FLIGHT_CAMERA, { x: sofa.current.position.x, y: sofa.current.position.y + 0.9, z: sofa.current.position.z });
   });
   show("thrusters", false);
   home();
   aim(CAMERA, LOOK);
   dust(SOFA.x, base + 0.1, SOFA.z, { count: 10, speed: 2, size: 0.4, duration: 0.9 });
  },
  pista: () =>
   trip("pista", async () => {
    const landing = offset("court", TRIPS.pista.sofa);
    await animate(0.45, (t) => (sofa.current.position.y = landing.y + 3 * (1 - (t / 0.45) ** 2)));
    dust(landing.x, landing.y + 0.1, landing.z, { count: 12, speed: 2, size: 0.4, duration: 0.9 });
    emit("sound", { id: "crate", x: landing.x, z: landing.z });
    await wait(TRIPS.pista.stay);
   }),
  casa: () =>
   trip("casa", async () => {
    emit("sound", { id: "chime" });
    await wait(TRIPS.casa.stay);
   }),
  nieve: async () => {
   const cosy = season?.id === "navidad";
   seatPlayer();
   await wait(0.8);
   show("snow", true);
   show("blanket", cosy);
   show("hat", cosy);
   await wait(4.6);
   show("snow", false);
  },
  planeta: async () => {
   seatPlayer();
   await wait(1);
   await animate(1, (t) => sofa.current.rotation.set(0, SOFA.turn + smooth(t) * Math.PI, 0));
   const start = performance.now(), from = { distance: rig.distance, lift: rig.lift };
   const sofaAt = { ...rig.focus }, centre = { x: 0, y: -PLANET.radius, z: 0 }, far = ORBIT_VIEW.distance * 2.6;
   // El foco baja al centro del planeta al ritmo al que se aleja la cámara, para no meterla bajo tierra
   const sinking = (distance) => smooth((distance - from.distance) / (ORBIT_VIEW.distance - from.distance));
   const galaxy = props.galaxy.current;
   galaxy.visible = true;
   await animate(ZOOM_OUT.seconds + ZOOM_OUT.hold, (_, camera) => {
    const t = Math.min(1, (performance.now() - start) / 1000 / ZOOM_OUT.seconds);
    rig.distance = from.distance * Math.pow(far / from.distance, t);
    const k = sinking(rig.distance);
    Object.assign(rig.focus, { x: sofaAt.x + (centre.x - sofaAt.x) * k, y: sofaAt.y + (centre.y - sofaAt.y) * k, z: sofaAt.z + (centre.z - sofaAt.z) * k });
    rig.lift = from.lift + (1 - from.lift) * smooth(t * 1.5);
    rig.tilt = ORBIT_VIEW.tilt * k;
    rig.bend = k;
    rig.space = Math.min(1, t * 1.8);
    const look = point.set(centre.x, centre.y, centre.z).sub(camera.position).normalize();
    galaxy.position.copy(camera.position).addScaledVector(look, 1400);
    galaxy.quaternion.copy(camera.quaternion);
    galaxy.material.opacity = smooth((t - 0.55) / 0.4);
   });
   await fade(1, 0.1);
   galaxy.visible = false;
   Object.assign(rig, { bend: 0, space: 0, tilt: 0 });
   backHome();
   await wait(0.3);
   await fade(0, 0.2);
  },
  teseracto: async () => {
   await trip("teseracto", async () => {
    run.current.offer = true;
    await wait(TRIPS.teseracto.stay);
    run.current.offer = false;
   });
   if (run.current.stay) await stayInside();
  },
 };

 const sit = async () => {
  const s = run.current;
  if (s.busy) return;
  s.busy = true;
  const gag = s.forced ?? nextGag(s.last);
  s.forced = null;
  s.last = gag;
  s.restore = shot(CAMERA, LOOK);
  await gags[gag]();
  emit("sofa", { gag });
  s.busy = false;
 };
 if (import.meta.env.DEV) window.__world.sofa = { next: (gag) => (run.current.forced = gag), state: run.current };

 useInteractable({
  position: () => ({ ...ahead(SOFA, SOFA.turn, 1.1), y: base }),
  radius: 1.6,
  height: 1.6,
  hint: () => (run.current.seated ? SOFA_TEXT.stand : SOFA_TEXT.sit),
  enabled: () => !run.current.busy && !run.current.inside && (run.current.seated || !player.frozen),
  action: () => (run.current.seated ? standUp() : sit()),
 });
 useInteractable({
  position: () => player.position,
  sign: () => sofa.current.localToWorld(mark.set(-1.5, 1.3, 0.3)),
  radius: 4,
  priority: 3,
  hint: TESSERACT_TEXT.stay,
  enabled: () => run.current.offer,
  action: () => {
   run.current.stay = true;
   run.current.offer = false;
  },
 });
 // Esc vuelve al sofá antes de que lo coja la pausa
 const leave = useRef(leaveTesseract);
 leave.current = leaveTesseract;
 useEffect(() => {
  const onKey = (event) => {
   if (event.key !== "Escape" || ui.open || !run.current.inside) return;
   event.stopImmediatePropagation();
   leave.current();
  };
  window.addEventListener("keydown", onKey, true);
  return () => window.removeEventListener("keydown", onKey, true);
 }, []);

 useFrame(({ camera }, rawDelta) => {
  const s = run.current;
  screen.tick(Math.min(rawDelta, 0.05));
  s.flight?.(performance.now(), camera);
  if (props.hat.current.visible && player.sockets?.Head_LookSocket) {
   player.sockets.Head_LookSocket.getWorldPosition(props.hat.current.position);
   props.hat.current.position.y += 0.2;
   props.hat.current.rotation.y = player.facing;
  }
  if (!s.riding) return;
  player.position.copy(sofa.current.localToWorld(point.copy(SEAT.player)));
  player.facing = sofa.current.rotation.y + Math.PI;
  if (woody.pin?.sofa) Object.assign(woody.pin, sofa.current.localToWorld(point.copy(SEAT.woody)), { facing: player.facing });
 });

 return (
  <>
   <mesh name="alfombra del salón" geometry={parts.rug} material={material} position={[SOFA.x + (TV.x - SOFA.x) * 0.5, base, SOFA.z + (TV.z - SOFA.z) * 0.5]} rotation-y={SOFA.turn} receiveShadow />
   <group ref={sofa} name="sofá" position={[SOFA.x, base, SOFA.z]} rotation-y={SOFA.turn}>
    <mesh geometry={parts.sofa} material={material} castShadow receiveShadow />
    <mesh ref={props.thrusters} geometry={parts.thrusters} material={material} visible={false} />
    <group ref={props.popper} name="alien con palomitas" position={[SEAT.alien, SOFA_SHAPE.seat, 0.12]} visible={false}>
     <group scale={alien.size} position-y={-alien.feet * alien.size}>
      <primitive object={alien.body} />
     </group>
     <mesh geometry={parts.popcorn} material={material} position={[0.16, 0.08, 0.2]} />
    </group>
    <mesh ref={props.remote} name="mando de la tele" geometry={parts.remote} material={material} position={[SEAT.woody.x - 0.1, SOFA_SHAPE.seat + 0.02, 0.38]} visible={false} />
    <mesh ref={props.blanket} name="manta" geometry={parts.blanket} material={material} position={[0, SOFA_SHAPE.seat + 0.13, 0.5]} visible={false} />
    <primitive ref={props.snow} object={parts.snow} position={[0, 0.3, 0.1]} visible={false} />
   </group>
   <mesh ref={props.hat} name="gorro de lana" geometry={parts.hat} material={material} visible={false} />
   <group name="tele" position={[TV.x, base, TV.z]} rotation-y={TV.turn}>
    <mesh geometry={parts.tv} material={material} castShadow receiveShadow />
    <mesh name="pantalla de la tele" material={screen.material} position={[0, TV_SHAPE.screen.y, TV_SHAPE.screen.z]}>
     <planeGeometry args={[TV_SHAPE.screen.width, TV_SHAPE.screen.height]} />
    </mesh>
   </group>
   <mesh ref={props.galaxy} name="galaxia" visible={false} scale={2600} frustumCulled={false} renderOrder={-6}>
    <planeGeometry />
    <meshBasicMaterial map={parts.galaxy} transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} blending={THREE.AdditiveBlending} userData={{ flat: true }} />
   </mesh>
   {away && (
    <Suspense fallback={null}>
     {away.place === "pocket" ? <Tesseract free={() => run.current.inside && !run.current.busy} onLeave={leaveTesseract} /> : <Elsewhere place={away.place} start={away.start} />}
    </Suspense>
   )}
  </>
 );
}
