import * as THREE from "three";
import { rig, view } from "../../../experience/state";
import { race } from "./state";

// Baja y cerca, mirando por encima del alerón. Con la velocidad se acerca un poco y el campo de visión se abre:
// la sensación la dan el ángulo, la vibración y lo que pasa al lado, no un coche que encoge en pantalla
export const CHASE = { back: 3.9, high: 1.4, close: 0.012, closest: 3.3, slack: 0.35, rise: 0.004, ahead: 4, lead: 0.12, look: 0.95, spring: 10, turn: 3.4, fov: 52, wide: 0.4, most: 18, boost: 10 };
// Con el móvil en vertical el campo de visión a lo ancho se queda en nada y el coche llenaba la pantalla: más atrás, más arriba y más abierta,
// con la mirada alta para que el coche quede abajo y la pista ocupe el resto. En apaisado solo sube un poco para que no se corte por abajo
const HANDHELD = { tall: { back: 2, high: 2.9, look: 2.7, fov: 24, closest: 1.8 }, wide: { back: 1.3, high: 1.3, look: 0.1, fov: 0, closest: 1.3 }, from: 1, full: 0.62 };
// En el salto grande sube y mira más lejos y más abajo: se ve dónde se va a caer
const FLIGHT = { high: 0.6, ahead: 4, down: 0.3 };
// En el semáforo empieza delante del coche y le da la vuelta por el lado de la pista (el garaje queda a la izquierda) hasta quedarse detrás
const INTRO = { turn: 2.35, time: 3, close: 0.15, low: 0.2 };
// La carretera vibra más cuanto más rápido, y la tierra mucho más
const ROAD = { base: 0, fast: 0.005, top: 50, sand: 0.012 };
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const eye = new THREE.Vector3(), trail = new THREE.Vector3(), look = new THREE.Vector3(), wanted = new THREE.Vector3(), forward = new THREE.Vector3(), velocity = new THREE.Vector3(), origin = new THREE.Vector3(), level = new THREE.Vector3();

function rumble(time, speed, sand) {
 if (STILL) return 0;
 const size = ROAD.base + ROAD.fast * Math.min(1, Math.abs(speed) / ROAD.top) + (sand ? ROAD.sand : 0);
 return (Math.sin(time * 37) + Math.sin(time * 53.7) * 0.6) * size;
}

const PLAIN = { back: 1, high: 1, look: 1, fov: 0, closest: 1 }, mixed = { ...PLAIN };
function framing(aspect) {
 if (!race.handheld) return PLAIN;
 const tall = THREE.MathUtils.smoothstep(HANDHELD.from - aspect, 0, HANDHELD.from - HANDHELD.full);
 for (const key in mixed) mixed[key] = THREE.MathUtils.lerp(HANDHELD.wide[key], HANDHELD.tall[key], tall);
 return mixed;
}

// «run» guarda el ojo, el rumbo y el brazo de un fotograma al siguiente; con run.eye a null la cámara salta a su sitio sin barrido
export function chase(run, { at, turn, linvel, speed, delta, intro, reach, boost, air, sand, time }) {
 velocity.set(linvel.x, 0, linvel.z);
 forward.set(0, 0, 1).applyQuaternion(turn).setY(0).normalize();
 if (velocity.length() > 4 && speed > 0) forward.lerp(velocity.normalize(), 0.5).normalize();
 // Gira detrás del coche con algo de retraso: el coche se ve girar en el plano en vez de arrastrar el horizonte con cada toque
 const heading = Math.atan2(forward.x, forward.z), swing = Math.atan2(Math.sin(heading - run.heading), Math.cos(heading - run.heading));
 run.heading = run.eye ? run.heading + swing * (1 - Math.exp(-CHASE.turn * delta)) : heading;
 forward.set(Math.sin(run.heading), 0, Math.cos(run.heading));
 const fast = Math.abs(speed), around = run.heading + INTRO.turn * intro;
 const frame = framing(view.camera?.aspect ?? 1.6);
 const back = Math.max(CHASE.closest * frame.closest, CHASE.back * frame.back - fast * CHASE.close) * (1 - INTRO.close * intro), high = (CHASE.high * frame.high + fast * CHASE.rise + air * FLIGHT.high) * (1 - INTRO.low * intro);
 look.copy(at).addScaledVector(forward, (CHASE.ahead + fast * CHASE.lead + air * FLIGHT.ahead) * (1 - intro)).setY(at.y + CHASE.look * frame.look - air * FLIGHT.down);
 wanted.set(at.x - Math.sin(around) * back, at.y + high, at.z - Math.cos(around) * back);
 if (!run.eye) run.eye = wanted.clone();
 run.eye.lerp(wanted, 1 - Math.exp(-CHASE.spring * delta));
 // El muelle se queda atrás a toda velocidad: nunca más lejos que el brazo y un poco de holgura
 trail.set(run.eye.x - at.x, 0, run.eye.z - at.z);
 const far = trail.length(), most = back + CHASE.slack;
 if (far > most) run.eye.set(at.x + (trail.x / far) * most, run.eye.y, at.z + (trail.z / far) * most);
 // El rayo va a ras del techo, que por arriba pasaría sobre el muro bajo. Pegada a un muro se queda a este lado y sube para mirar por encima;
 // al despegarse vuelve atrás sin saltos
 origin.copy(at).setY(at.y + 1.2);
 level.copy(run.eye).setY(origin.y);
 const length = origin.distanceTo(level) || 1;
 run.arm = Math.min(Math.max(0, reach(origin, level) * length - 0.4) / length, run.arm + delta * 1.5);
 eye.copy(origin).lerp(run.eye, run.arm);
 eye.y += (1 - run.arm) * 2 + rumble(time, speed, sand);
 const tall = Math.max(1, 1.15 / (view.camera?.aspect ?? 1.6)), across = Math.hypot(eye.x - look.x, eye.z - look.z);
 const distance = across / (10.41 * tall);
 Object.assign(rig, { focus: { x: look.x, y: look.y, z: look.z }, distance, tilt: 0, yaw: Math.atan2(eye.x - look.x, eye.z - look.z), lift: (eye.y - look.y) / (8.43 * distance * tall), cut: true });
 if (!view.camera) return;
 view.camera.fov = CHASE.fov + frame.fov + Math.min(CHASE.most, fast * CHASE.wide) + boost * CHASE.boost;
 view.camera.updateProjectionMatrix();
}
