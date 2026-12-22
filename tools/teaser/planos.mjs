// Los planos del teaser. prepare y take se ejecutan dentro de la página: prepare coloca la escena con el tiempo de verdad
// y take(t, vertical) se llama en cada fotograma, con t en segundos desde el principio del plano, para mover a los personajes y la cámara

const LIT_LAB = { "lab-energia": JSON.stringify({ version: 1, on: ["dosia", "epidos", "chuchometro", "viajes"], guided: true, lit: true }) };

// Lo que comparten los planos: colocar a los dos, andar en una dirección y dar con la nave
const kit = () => {
 const w = window.__world;
 window.__set = {
  place(x, z, facing, dog) {
   const y = w.world().height(x, z);
   w.player.position.set(x, y, z);
   w.player.velocity.set(0, 0, 0);
   w.player.facing = facing;
   w.rig.cut = true;
   const [dx, dz] = dog ?? [x + Math.sin(facing) * 1.6 + 0.7, z + Math.cos(facing) * 1.6];
   w.woody.position.set(dx, w.world().height(dx, dz), dz);
  },
  walk(x, z, pace = 0.8) {
   const length = Math.hypot(x, z) || 1;
   Object.assign(w.input.stick, { x: (x / length) * pace, y: (z / length) * pace });
  },
  note() {
   const spot = (one) => [one.x, one.y, one.z].map((value) => value.toFixed(1)).join(" ");
   return `astronauta ${spot(w.player.position)} · Woody ${spot(w.woody.position)} (${w.woodyBrain.mode}) · nave ${spot(w.ship.body.position)} (${w.ship.flight.phase} ${w.ship.flight.time.toFixed(2)})${window.__set.race?.car ? ` · coche ${spot(window.__set.race.car.position)} s=${window.__set.T.nearest(window.__set.race.car.position.x, window.__set.race.car.position.z).s.toFixed(0)}` : ""}`;
  },
  ship: () => [...w.interactables].find((one) => typeof one.hint === "function" && /nave|Aterrizar/.test(one.hint() ?? "")),
  until: (test, most = 30000) => new Promise((resolve, reject) => {
   const from = performance.now();
   const look = () => (test() ? resolve() : performance.now() - from > most ? reject(new Error("no llega")) : setTimeout(look, 100));
   look();
  }),
 };
};
const withKit = (prepare) => new Function("vertical", `(${kit})(); return (${prepare})(vertical);`);

// En órbita y lista para bajar: el plano empieza con la nave ya arriba
const toOrbit = async () => {
 const { ship, until } = window.__set;
 ship().action();
 await until(() => window.__world.ship.flight.phase === "orbit");
};

export const LOADER = {
 id: "01-carga",
 seconds: 3,
 from: 4,
 prepare: () => {
  document.querySelectorAll(".ld-brand, .ld-info").forEach((one) => (one.style.display = "none"));
  for (const one of document.getAnimations()) one.pause();
  window.__held = document.getAnimations();
 },
 frame: (seconds, k, vertical) => {
  for (const one of window.__held) one.currentTime = seconds * 1000;
  const loader = document.querySelector("#loader");
  loader.style.transformOrigin = vertical ? "50% 62%" : "50% 70%";
  loader.style.transform = `scale(${1 + 0.07 * k})`;
 },
};

export const SHOTS = [
 {
  id: "02-aterrizaje",
  query: "world=living&hora=atardecer",
  seconds: 3,
  lead: 2.7,
  prepare: withKit(toOrbit),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set;
   if (!set.landing && t >= -3.6) set.landing = (set.ship().action(), true);
   w.player.hidden = true;
   const ship = w.ship.body.position, k = ease((t + 0.5) / 4);
   const look = Math.max(ship.y + 2.6, 3.2);
   w.film = vertical
    ? { position: [4.4 - k * 0.5, 0.42, 12.6 - k * 0.8], look: [0, Math.min(look, 30) * 0.92 + 0.6, 0], fov: 58 }
    : { position: [6.5 - k * 0.8, 0.42, 9.5 - k * 0.8], look: [0, Math.min(look, 30) * 0.8 + 0.4, 0], fov: 50 };
  },
 },
 {
  id: "03-aldea",
  query: "world=living&hora=atardecer",
  seconds: 3,
  prepare: withKit(() => window.__set.place(-17.4, 0.3, Math.PI / 2, [-15.2, 0.5])),
  take: (t, vertical) => {
   const w = window.__world, p = w.player.position;
   window.__set.walk(-1, 0, 0.6);
   const x = p.x + 1.1;
   w.film = vertical ? { position: [x, 1.35, 4.3], look: [x, 2.3, p.z], fov: 70 } : { position: [x, 1.35, 3.9], look: [x, 1.8, p.z], fov: 50 };
  },
 },
 {
  id: "04-jardin",
  query: "world=living&hora=atardecer",
  seconds: 3,
  prepare: withKit(() => window.__set.place(19, 4.2, Math.PI, [19, 6.5])),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set, p = w.player.position, d = w.woody.position;
   // Woody va delante como cuando guía: es su «Woody te lleva», con la ruta puesta a mano por el puente del jardín
   if (!set.going && t >= -0.7) {
    set.going = true;
    Object.assign(w.woodyBrain, { mode: "guide", route: [{ x: 19, z: 13.4 }, { x: 19, z: 21.4 }, { x: 19, z: 30 }], routeIndex: 0, place: { id: "cohete" }, waiting: false, rest: 0, detour: null, posture: "stand" });
   }
   if (set.going) set.walk(0, 1);
   const k = ease((t + 0.5) / 4);
   const aim = [(p.x + d.x) / 2, 0, (p.z + d.z * 2) / 3];
   w.film = vertical
    ? { position: [17.9, 0.5, 4.3 + k * 0.7], look: [19.3, 1.5, 13.4], fov: 58 }
    : { position: [16.6, 0.5, 12.5 + k * 0.6], look: [aim[0], 1.25, aim[2]], fov: 40 };
  },
 },
 {
  id: "05a-despegue",
  query: "world=living&hora=atardecer",
  seconds: 3,
  prepare: withKit(() => {}),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set;
   if (!set.launched && t >= -0.4) set.launched = (set.ship().action(), true);
   const ship = w.ship.body.position, k = ease((t + 0.5) / 4);
   w.film = vertical
    ? { position: [5.5, 0.5 + k * 0.4, 10.5], look: [0, 4.2 + (ship.y) * 0.75, 0], fov: 58 }
    : { position: [-9, 0.5 + k * 0.4, 11.5], look: [0, 3.6 + (ship.y) * 0.7, 0], fov: 46 };
  },
 },
 {
  id: "05b-luna",
  query: "world=twisted",
  seconds: 3,
  lead: 2.7,
  prepare: withKit(toOrbit),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set;
   if (!set.landing && t >= -3.6) set.landing = (set.ship().action(), true);
   w.player.hidden = true;
   const k = ease((t + 0.5) / 4);
   w.film = vertical
    ? { position: [-2.2, 1.6 + k * 0.5, 19 - k * 1.5], look: [1.4, 10.5, -20], fov: 62 }
    : { position: [-5, 1.8 + k * 0.5, 24 - k * 2], look: [2, 8.2, -20], fov: 44 };
  },
 },
 {
  id: "06-puente",
  query: "world=twisted",
  seconds: 3,
  prepare: withKit(() => window.__set.place(-13, -27, -Math.PI / 2, [-15.1, -26.2])),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, p = w.player.position;
   if (t > -0.7) window.__set.walk(7, -2.5, 0.6);
   const k = ease((t + 0.5) / 4), turn = -0.55 + k * 0.75, reach = vertical ? 8.2 : 10.5;
   w.film = { position: [-8.9 + Math.sin(turn) * reach, 8.6 + k * 0.5, -28.45 + Math.cos(turn) * reach], look: [-8.9 + (p.x + 8.9) * (vertical ? 0.8 : 0.35), vertical ? 9.2 : 8.1, -28.45 + (p.z + 28.45) * (vertical ? 0.8 : 0.35)], fov: vertical ? 50 : 36 };
  },
 },
 {
  id: "07-alien",
  query: "world=cosmic",
  saved: LIT_LAB,
  seconds: 3,
  prepare: withKit(async () => {
   const w = window.__world;
   window.__set.place(9, 6, 0);
  }),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set;
   // El alien saluda a quien se le acerca: el astronauta espera fuera de cuadro, al lado de la cámara
   // La película corre con el reloj de verdad mientras carga: se pone en un punto fijo para que no toque el intermedio
   if (!set.reel) set.reel = (w.shorts.seek(0, 3), true);
   if (!set.near && t >= 0.1) set.near = (vertical ? set.place(4.6, -1.6, 0, [5.8, -0.8]) : set.place(4.4, -2.2, 0, [5.6, -1.2]), true);
   const k = ease((t + 0.5) / 4);
   w.film = vertical
    ? { position: [5.7 - k * 0.5, 1.3, -3.6 + k * 0.2], look: [-3, 2.5, -8], fov: 40 }
    : { position: [3.9 - k * 0.6, 1.2, -3.2 + k * 0.25], look: [-3.6, 1.7, -8.9], fov: 32 };
  },
 },
 {
  id: "08-salto",
  query: "world=cosmic",
  saved: LIT_LAB,
  seconds: 3,
  speed: 0.4,
  prepare: withKit(async () => {
   const w = window.__world, { until } = window.__set;
   const [layout, T, leap, { race }] = await Promise.all([import("/src/worlds/cosmic/layout.js"), import("/src/worlds/cosmic/circuit/track.js"), import("/src/worlds/cosmic/circuit/leap.js"), import("/src/worlds/cosmic/circuit/state.js")]);
   window.__set.place(layout.PIT_GATE.x, layout.PIT_GATE.z, 0);
   await until(() => race.enter);
   race.enter();
   await until(() => race.hud.stage === "racing");
   Object.assign(window.__set, { T, race, hoop: T.sampleAt(leap.HOOP.s), far: T.sampleAt(leap.HOOP.s + 13), ramp: T.sampleAt(T.LEAP.from - 10) });
  }),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, set = window.__set, { T, race } = set;
   if (!set.flying && t >= -0.65) {
    const { sim, run } = w.circuit, speed = 36;
    sim.place(set.ramp);
    sim.car.body.setLinvel({ x: Math.sin(set.ramp.heading) * speed, y: 0, z: Math.cos(set.ramp.heading) * speed }, true);
    set.flying = true;
   }
   const car = race.car.position, q = race.car.quaternion;
   // Recto y a fondo hasta el borde; en el aire no se toca nada para que caiga limpio
   const near = T.nearest(car.x, car.z), aim = T.sampleAt(near.s + 14);
   const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
   const off = Math.atan2(aim.x - car.x, aim.z - car.z) - heading;
   const grounded = near.s < T.LEAP.lip - 1 || near.s > T.LEAP.lip + 30;
   Object.assign(race.touch, { steer: grounded ? Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2.2)) : 0, throttle: grounded && near.s < T.LEAP.lip, brake: false, handbrake: false });
   const k = ease((t + 0.2) / 1.6), { far } = set;
   const side = [Math.cos(far.heading), -Math.sin(far.heading)];
   const out = vertical ? 1.8 : 3.4, hoop = set.hoop, to = 0.5 + 0.45 * k;
   w.film = { position: [far.x + side[0] * out, 1 + k * 0.5, far.z + side[1] * out], look: [hoop.x + (car.x - hoop.x) * to, (vertical ? 4.2 : 3) + (car.y - 2) * to, hoop.z + (car.z - hoop.z) * to], fov: vertical ? 66 : 52 };
  },
 },
 {
  id: "09-cierre",
  query: "world=living&hora=atardecer",
  seconds: 3,
  prepare: withKit(async () => {
   window.__set.place(-39.3, -9.2, Math.PI / 2 + 0.3, [-39.0, -7.9]);
   window.__world.woody.facing = Math.PI / 2;
   await new Promise((resolve) => setTimeout(resolve, 2500));
  }),
  take: (t, vertical) => {
   const w = window.__world, { ease } = window.__reel.kit, p = w.player.position;
   const k = ease((t + 0.5) / 4);
   w.film = vertical
    ? { position: [p.x + 3.7, 1.35 + k * 0.25, p.z - 0.6], look: [p.x - 20, 5.8 + k * 1.1, p.z + 7.5], fov: 54 }
    : { position: [p.x + 4.4, 1.35 + k * 0.3, p.z - 0.9], look: [p.x - 20, 3.6 + k * 0.8, p.z + 7.5], fov: 40 };
  },
 },
];
