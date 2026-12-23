import * as THREE from "three";

export const input = {
 keys: { forward: false, back: false, left: false, right: false, run: false },
 stick: { x: 0, y: 0 },
 jumpQueued: false,
 actionQueued: false,
};

export const player = {
 position: new THREE.Vector3(),
 velocity: new THREE.Vector3(),
 facing: Math.PI,
 grounded: true,
 hidden: false,
 frozen: false,
 shot: null,
 seated: false,
 pose: null,
 asleep: false,
 dribble: null,
 pinned: false,
 auto: null,
 gesture: false,
 act: null,
 sockets: null,
};

export const woody = {
 position: new THREE.Vector3(),
 facing: Math.PI,
 mode: "follow",
 guideTo: null,
 tips: true,
 post: null,
 pin: null,
 wag: false,
 leadOut: 0,
};
export const WOODY_LEAD = 1.2;

export const rig = { focus: null, distance: 1, zoom: 1, shake: 0, space: 0, bend: 0, cards: null, intro: 1, introTarget: 1, yaw: 0, lift: 1, viewYaw: 0, cut: false };
const asked = import.meta.env?.DEV && typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("radio")) : 0;
export const PLANET = { radius: asked >= 20 && asked <= 80 ? asked : 32 };
function orbitView(radius) {
 const off = (20 * Math.PI) / 180;
 const far = radius * 4 + 24;
 const height = 13.4 * Math.sin((39 * Math.PI) / 180), back = 13.4 * Math.cos((39 * Math.PI) / 180);
 const distance = (far * Math.cos(off)) / height;
 return {
  focus: [0, -radius, 0],
  distance,
  tilt: (1 - (far * Math.sin(off)) / (back * distance)) / 0.82,
  camera: [0, far * Math.cos(off) - radius, far * Math.sin(off)],
  ship: [0, (far - 60) * Math.cos(off) - radius, (far - 60) * Math.sin(off)],
  shipAway: 60,
 };
}
export const ORBIT_VIEW = orbitView(PLANET.radius);
export const ZOOM = { min: 0.72, max: 1.9 };
export function zoomBy(factor) {
 rig.zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, rig.zoom * factor));
}

export const WELCOME = { origin: [0, 150, 78], centre: 1.3, span: [7.9, 7.3], fov: 40 };
// La portada avisa a la escena de que el ratón está sobre «Aterrizar» o el bocadillo, para que el astronauta salude
export const invite = { hover: false };
const pose = { camera: [0, 0, 0], look: [0, 0, 0] };
export function welcomePose(aspect) {
 const [tall, wide] = WELCOME.span;
 const slope = 2 * Math.tan((WELCOME.fov * Math.PI) / 360);
 let height, x, y;
 if (aspect < 1) {
  height = Math.max(wide / aspect, tall / 0.58);
  x = 0;
  y = WELCOME.centre - height * 0.005;
 } else {
  height = Math.max(tall / 0.965, wide / 0.58 / aspect);
  x = -height * aspect * 0.195;
  y = WELCOME.centre;
 }
 const distance = height / slope;
 pose.camera = [x, y + distance * 0.07, distance];
 pose.look = [x, y, 0];
 return pose;
}

export const voyage = { phase: "idle", to: null, towards: null, canLeave: false, spot: null, keys: null };

export const events = new EventTarget();
export const emit = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));

export const game = { score: 0, minigame: null };

export const ui3d = {
 hint: null,
 toasts: [],
 achievement: null,
 medals: [],
 speech: null,
};

export const view = { camera: null };

export const ui = { open: 0, touch: false };

// El modo foto: la cámara gira libre alrededor del astronauta y shoot, si está, recibe la siguiente imagen a 1920×1080
export const photo = { active: false, yaw: 0, pitch: 0.6, distance: 12, fresh: false, shoot: null };

export const interactables = new Set();
export function setHint(text, at) {
 if (!text) {
  ui3d.hint = null;
  return;
 }
 if (!ui3d.hint) ui3d.hint = { text, x: 0, y: 0, z: 0 };
 ui3d.hint.text = text;
 ui3d.hint.x = at.x;
 ui3d.hint.y = at.y;
 ui3d.hint.z = at.z;
}

export function queueAction() {
 input.actionQueued = true;
}

export function releaseMovement() {
 const { keys, stick } = input;
 keys.forward = keys.back = keys.left = keys.right = keys.run = false;
 stick.x = stick.y = 0;
 input.jumpQueued = false;
 input.actionQueued = false;
}

if (import.meta.env.DEV) {
 window.__world = { input, player, woody, rig, game, interactables, ui3d, voyage, ui };
 import("../dev/probe.js");
}
