import * as THREE from "three";

// La cámara de quien va sentado: mira desde un punto fijo hacia algo que tiene que caber entero.
// Mientras hay asiento la del jugador no se actualiza; su plano queda congelado y a él se vuelve al levantarse
export const seat = { shot: null, blend: 0, leaving: false, rising: false, moved: null, turn: 0, tilt: 0 };

const TIME = 0.8;
const LIMIT = { turn: THREE.MathUtils.degToRad(25), tilt: THREE.MathUtils.degToRad(10) };
const LOOK = { drag: 0.0032, follow: 12, back: 4 };
// De cerca hace falta un plano próximo corto para que no corte el salpicadero; lejos, el de siempre evita parpadeos en el fondo
const NEAR = 0.08;
const FIT = { edge: 0.95, least: 38, most: 110 };
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const drag = { on: false, turn: 0, tilt: 0 };
const probe = new THREE.PerspectiveCamera();
const pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 40, aspect: 0 };
const from = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
const angles = new THREE.Euler(0, 0, 0, "YXZ"), point = new THREE.Vector3(), glance = new THREE.Quaternion();
const smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);

// shot: { eye, target, corners, low } — «low» es hasta dónde se ve por debajo del horizonte, en grados
export function takeSeat(shot) {
 Object.assign(seat, { shot, leaving: false, rising: false, moved: null, turn: 0, tilt: 0 });
 Object.assign(drag, { on: false, turn: 0, tilt: 0 });
 pose.aspect = 0;
}

// «moved» es lo que se ha desplazado el jugador respecto a donde se sentó, para llevarse consigo el plano al que se vuelve
export function leaveSeat(moved) {
 if (!seat.shot || seat.leaving) return;
 Object.assign(seat, { leaving: true, rising: true, moved });
 Object.assign(drag, { on: false, turn: 0, tilt: 0 });
}
// El astronauta ya está de pie en su sitio: hasta entonces la cámara del jugador no puede empezar a seguirlo
export function standClear() {
 seat.rising = false;
}
export function dropSeat() {
 Object.assign(seat, { shot: null, blend: 0, leaving: false, rising: false, moved: null });
}

export const isSeated = () => seat.shot !== null;

export function glanceStart() {
 drag.on = isSeated() && !seat.leaving;
}
export function glanceMove(dx, dy) {
 if (!drag.on) return;
 drag.turn = THREE.MathUtils.clamp(drag.turn + dx * LOOK.drag, -LIMIT.turn, LIMIT.turn);
 drag.tilt = THREE.MathUtils.clamp(drag.tilt + dy * LOOK.drag, -LIMIT.tilt, LIMIT.tilt);
}
export function glanceEnd() {
 Object.assign(drag, { on: false, turn: 0, tilt: 0 });
}

const slope = (eye, at) => Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z));

// Encuadra desde el salpicadero hasta el borde de arriba y abre el campo de visión solo lo que pidan las esquinas
function compose({ eye, target, corners, low }, aspect) {
 const top = Math.max(...corners.map((corner) => slope(eye, corner))) + 0.04, bottom = -THREE.MathUtils.degToRad(low);
 angles.set((top + bottom) / 2, Math.atan2(eye.x - target.x, eye.z - target.z), 0);
 probe.position.copy(eye);
 probe.quaternion.setFromEuler(angles);
 probe.aspect = aspect;
 probe.updateMatrixWorld();
 let fov = Math.max(FIT.least, THREE.MathUtils.radToDeg(top - bottom));
 for (; fov < FIT.most; fov += 1) {
  probe.fov = fov;
  probe.updateProjectionMatrix();
  if (corners.every((corner) => { point.copy(corner).project(probe); return Math.abs(point.x) < FIT.edge && Math.abs(point.y) < FIT.edge; })) break;
 }
 pose.position.copy(probe.position);
 pose.quaternion.copy(probe.quaternion);
 pose.fov = fov;
 pose.aspect = aspect;
}

// «camera» llega con el plano congelado del jugador y sale con la mezcla de los dos; «lens» son el campo de visión y el plano próximo de siempre
export function placeSeat(camera, delta, lens) {
 if (pose.aspect !== camera.aspect) compose(seat.shot, camera.aspect);
 const step = STILL ? 1 : delta / TIME;
 seat.blend = THREE.MathUtils.clamp(seat.blend + (seat.leaving ? -step : step), 0, 1);
 const ease = 1 - Math.exp(-(drag.on ? LOOK.follow : LOOK.back) * delta);
 seat.turn += (drag.turn - seat.turn) * ease;
 seat.tilt += (drag.tilt - seat.tilt) * ease;

 const k = smooth(seat.blend);
 from.position.copy(camera.position);
 from.quaternion.copy(camera.quaternion);
 angles.setFromQuaternion(pose.quaternion);
 angles.set(angles.x + seat.tilt, angles.y + seat.turn, 0);
 glance.setFromEuler(angles);
 camera.position.lerpVectors(from.position, pose.position, k);
 camera.quaternion.slerpQuaternions(from.quaternion, glance, k);
 camera.fov = THREE.MathUtils.lerp(lens.fov, pose.fov, k);
 camera.near = THREE.MathUtils.lerp(lens.near, NEAR, k);
 camera.updateProjectionMatrix();
 if (seat.leaving && !seat.rising && seat.blend === 0) seat.shot = null;
}
