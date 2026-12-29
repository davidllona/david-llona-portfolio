import * as THREE from "three";

// Woody_Shake trae dos poses por vaivén: el lomo salta de lado a lado en cada fotograma y se ve como un temblor.
// Esta es la misma sacudida hecha onda: nace en la cabeza, baja por el lomo y se apaga en la cola, con las patas plantadas
const NAME = "Woody_Shake";
const LONG = 1.55, RATE = 60;
const BEAT = { from: 4.6, to: 3.4 };
const RISE = 0.24, FALL = 0.62;
const NOD = 9;
// Grados que rueda cada hueso sobre el largo del cuerpo y segundos que llega tarde respecto a la cabeza
const ROLL = {
 hips: [5, 0.12],
 spine: [10, 0.085],
 chest: [15, 0.055],
 neck: [22, 0.025],
 head: [34, 0],
 tail1: [12, 0.17],
 tail2: [20, 0.2],
 tail3: [28, 0.235],
 tail4: [34, 0.27],
 tail5: [38, 0.3],
};
const PLANTED = ["scapulaL", "scapulaR", "thighL", "thighR"];
// Las orejas se abren con la vuelta y hacia dentro topan con la cabeza
const EARS = { ear1L: [1, 24, 0.05], ear2L: [1, 30, 0.09], ear1R: [-1, 24, 0.05], ear2R: [-1, 30, 0.09] };
const OPEN = 10, INWARD = -6;

const ALONG = new THREE.Vector3(0, 0, 1), ACROSS = new THREE.Vector3(1, 0, 0);
const rad = THREE.MathUtils.degToRad;

const swell = (t) => (t <= 0 || t >= LONG ? 0 : THREE.MathUtils.smoothstep(t, 0, RISE) * (1 - THREE.MathUtils.smoothstep(t, LONG - FALL, LONG)));
const wave = (t) => Math.sin(Math.PI * 2 * (BEAT.from * t + ((BEAT.to - BEAT.from) * t * t) / (2 * LONG)));

function turnOf(name, t, out) {
 const nod = new THREE.Quaternion();
 const roll = (degrees, late) => degrees * swell(t) * wave(Math.max(0, t - late));
 out.identity();
 if (EARS[name]) {
  const [side, degrees, late] = EARS[name];
  const head = roll(...ROLL.head), swing = Math.max(INWARD, (roll(degrees, late) - head) * side + OPEN * swell(t));
  out.setFromAxisAngle(ALONG, rad(head + swing * side));
 } else if (ROLL[name]) out.setFromAxisAngle(ALONG, rad(roll(...ROLL[name])));
 if (name === "head" || EARS[name]) out.multiply(nod.setFromAxisAngle(ACROSS, rad(NOD * swell(t))));
 return out;
}

export function shakeClip(scene, animations) {
 const rest = new Map([[scene, new THREE.Quaternion()]]);
 scene.traverse((node) => node !== scene && rest.set(node, rest.get(node.parent).clone().multiply(node.quaternion)));
 const count = Math.round(LONG * RATE) + 1;
 const times = Float32Array.from({ length: count }, (_, i) => (i / (count - 1)) * LONG);
 const above = new THREE.Quaternion(), own = new THREE.Quaternion();
 const tracks = [...Object.keys(ROLL), ...PLANTED, ...Object.keys(EARS)].map((name) => {
  const bone = scene.getObjectByName(name), values = new Float32Array(count * 4);
  times.forEach((t, i) => {
   turnOf(bone.parent.name, t, above).multiply(rest.get(bone.parent)).invert();
   above.multiply(turnOf(name, t, own)).multiply(rest.get(bone)).toArray(values, i * 4);
  });
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
 });
 const lids = animations.find((one) => one.name === NAME).tracks.filter((track) => /^eyelid_/.test(track.name));
 return new THREE.AnimationClip(NAME, LONG, [...tracks, ...lids]);
}
