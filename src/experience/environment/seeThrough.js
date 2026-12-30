import * as THREE from "three";
import { dot, float, fract, max, positionView, screenCoordinate, screenUV, smoothstep, step, uniform, vec2 } from "three/tsl";
import { isSeated } from "../seatCamera";
import { player, woody } from "../state";

const CLEAR = 0.105, EDGE = 0.17;
// Una copa a la altura del astronauta le tapa medio cuerpo aunque esté casi a su lado: hueco más ancho y que empieza antes
const WIDE = { clear: 0.16, edge: 0.25 };
const EARLY = [-0.2, 0.35];
// Woody es pequeño: su hueco es más estrecho, solo para que una farola o un poste delante no parezca que lo atraviesa
const WOODY_CLEAR = 0.045, WOODY_EDGE = 0.085;
// Bajo una copa, con ese hueco tan justo parecía subido encima del árbol: ahí se abre casi como el del astronauta
const WOODY_WIDE = { clear: 0.09, edge: 0.16 };

const view = { screen: uniform(new THREE.Vector2(0.5, 0.5)), depth: uniform(-20), aspect: uniform(1.6), woody: uniform(new THREE.Vector2(0.5, 0.5)), woodyDepth: uniform(1e4), near: uniform(0) };
const point = new THREE.Vector3();
const box = new THREE.Box3(), caster = new THREE.Raycaster(), aim = new THREE.Vector3();
// Una casa que tapa al astronauta se desvanece entera con un tramado fino: con un círculo difuminado se le verían las paredes por dentro
const WHOLE = { gone: 0.85, rate: 7, lifts: [0.35, 1, 1.6], every: 4 };
const frame = { count: 0, dt: 0, camera: null, open: true };

const holeAt = (screen, depth, clear, edge, from = 0.35, to = 1.5) => {
 const away = screenUV.sub(screen).mul(vec2(view.aspect, 1)).length();
 return smoothstep(edge, clear, away).mul(smoothstep(depth.add(from), depth.add(to), positionView.z));
};

// Primero la caja y, si la cruza, la malla: la caja de un edificio grande tapa mucho más que el edificio
function hides(object) {
 if (player.hidden || !frame.open) return false;
 if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
 box.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
 const covers = (target, lift) => {
  aim.set(target.x, target.y + lift, target.z);
  caster.set(frame.camera.position, aim.sub(frame.camera.position).normalize());
  caster.far = frame.camera.position.distanceTo(aim.set(target.x, target.y + lift, target.z)) - 0.4;
  return caster.ray.intersectsBox(box) && caster.intersectObject(object, false).length > 0;
 };
 return WHOLE.lifts.some((lift) => covers(player.position, lift) || covers(woody.position, lift * 0.4));
}

function wholeFade(object) {
 const memo = object.userData;
 // Lo que va colgado de otra pieza (las luces de un cartel) se va y vuelve con ella
 if (memo.fadesWith) return wholeFade(memo.fadesWith);
 if (memo.fadeFrame === frame.count || !frame.camera) return memo.fade ?? 0;
 memo.fadeFrame = frame.count;
 if ((frame.count + object.id) % WHOLE.every === 0) memo.fadeTarget = hides(object) ? WHOLE.gone : 0;
 const target = memo.fadeTarget ?? 0;
 memo.fade = (memo.fade ?? 0) + (target - (memo.fade ?? 0)) * Math.min(1, frame.dt * WHOLE.rate);
 return memo.fade;
}

export function seeThroughGap({ wide = false, early = wide } = {}) {
 const gap = max(holeAt(view.screen, view.depth, CLEAR, EDGE), holeAt(view.woody, view.woodyDepth, WOODY_CLEAR, WOODY_EDGE));
 if (!wide) return gap;
 const reach = early ? EARLY : [];
 return max(gap, holeAt(view.screen, view.depth, WIDE.clear, WIDE.edge, ...reach), holeAt(view.woody, view.woodyDepth, WOODY_WIDE.clear, WOODY_WIDE.edge, ...reach));
}

// «front»: [desde, hasta] metros por delante del astronauta; lo que queda más cerca de la cámara que eso no se pinta,
// para piezas altas y finas (una torre de luz) que en primer plano cruzan la pantalla entera
export function withSeeThrough(material, { whole = false, wide = false, early = wide, both = false, front = null } = {}) {
 const close = smoothstep(view.near.sub(0.8), view.near, positionView.z.negate()).oneMinus();
 let hole = seeThroughGap({ wide, early });
 if (front) hole = max(hole, smoothstep(view.depth.add(front[0]), view.depth.add(front[1]), positionView.z));
 if (whole) {
  const fade = uniform(0).onObjectUpdate(({ object }) => wholeFade(object));
  const noise = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
  // El alero que solo le pisa los pies no llega a cruzar ningún rayo: ahí abre el hueco de siempre
  hole = both ? max(step(noise.add(1e-3), fade), hole) : step(noise.add(1e-3), fade);
 }
 material.opacityNode = float(1).sub(max(hole, close));
 material.blending = THREE.CustomBlending;
 material.blendSrc = THREE.SrcAlphaFactor;
 material.blendDst = THREE.OneMinusSrcAlphaFactor;
 material.alphaTest = 0.02;
 material.userData.seeThrough = true;
 return material;
}

export function setSeeThroughNear(meters) {
 view.near.value = meters;
}

export function drawAfterSeeThrough(material) {
 material.userData.afterSeeThrough = true;
 return material;
}

const turn = (item) => (item.material.userData.afterSeeThrough ? 2 : item.material.userData.seeThrough ? 1 : 0);
export function seeThroughOrder(a, b) {
 if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
 const first = turn(a) - turn(b);
 if (first !== 0) return first;
 if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
 if (a.z !== b.z) return a.z - b.z;
 return a.id - b.id;
}

function project(target, lift, camera, screen) {
 point.copy(target).setY(target.y + lift).applyMatrix4(camera.matrixWorldInverse);
 const depth = point.z;
 point.applyMatrix4(camera.projectionMatrix);
 screen.set(point.x * 0.5 + 0.5, 0.5 - point.y * 0.5);
 return depth;
}

export function updateSeeThrough(camera, size, delta, open = true) {
 frame.count += 1;
 frame.dt = delta;
 frame.camera = camera;
 frame.open = open;
 // Sentado, la cámara está dentro del coche: abrir hueco hacia el astronauta agujerearía el salpicadero
 const covered = open && !player.hidden && !isSeated();
 view.woodyDepth.value = covered ? project(woody.position, 0.4, camera, view.woody.value) : 1e4;
 point.copy(player.position).setY(player.position.y + 1).applyMatrix4(camera.matrixWorldInverse);
 view.depth.value = covered ? point.z : 1e4;
 point.applyMatrix4(camera.projectionMatrix);
 view.screen.value.set(point.x * 0.5 + 0.5, 0.5 - point.y * 0.5);
 view.aspect.value = size.width / size.height;
}
