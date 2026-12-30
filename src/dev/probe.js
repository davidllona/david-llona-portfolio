import * as THREE from "three";
import { within } from "../worlds/collision";

const w = window.__world;
const ray = new THREE.Raycaster();
const from = new THREE.Vector3(), dir = new THREE.Vector3();

const label = (object) => {
 const names = [];
 for (let o = object; o && names.length < 4; o = o.parent) if (o.name) names.unshift(o.name);
 return names.join("/") || `(${object.type})`;
};

const down = new THREE.Vector3(0, -1, 0);
const COLUMN = [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]];

w.probe = {
 footprint(ids, { cell = 0.3, low = 0.3, high = 1.5, margin = 0.6, bounds } = {}) {
  const world = w.world();
  const set = new Set(ids), targets = [];
  const box = new THREE.Box3();
  w.scene.traverse((o) => { if (o.isMesh && set.has(o.id)) { targets.push(o); if (!bounds) box.expandByObject(o); } });
  if (bounds) box.set(new THREE.Vector3(bounds[0] + margin, 0, bounds[1] + margin), new THREE.Vector3(bounds[2] - margin, 0, bounds[3] - margin));
  const x0 = Math.round((box.min.x - margin) / cell) * cell, z0 = Math.round((box.min.z - margin) / cell) * cell;
  const rows = [];
  for (let z = z0; z < box.max.z + margin - 1e-6; z += cell) {
   let row = "";
   for (let x = x0; x < box.max.x + margin - 1e-6; x += cell) {
    from.set(x, world.height(x, z) + high, z);
    ray.set(from, down);
    ray.far = high - low;
    row += ray.intersectObjects(targets, false).length ? "#" : ".";
   }
   rows.push(row);
  }
  return { x0, z0, cell, rows };
 },
 sweep({ step = 0.3, ids, radius = 0.42, low = 0.3, high = 1.5, start, extent = 50, agent }) {
  const world = w.world();
  const set = new Set(ids), targets = [];
  w.scene.traverse((o) => { if (o.isMesh && set.has(o.id)) targets.push(o); });
  const n = Math.round((extent * 2) / step) + 1;
  const at = (i) => -extent + i * step;
  const free = (x, z) => {
   for (const c of world.colliders) {
    if (c.active !== false && within(c, x, z, c.r + radius - 0.02)) return false;
   }
   return true;
  };
  const reached = new Uint8Array(n * n);
  const si = Math.round((start[0] + extent) / step), sj = Math.round((start[1] + extent) / step);
  const queue = [si + sj * n];
  reached[queue[0]] = 1;
  while (queue.length) {
   const cell = queue.pop(), i = cell % n, j = (cell - i) / n;
   const fromY = world.height(at(i), at(j));
   for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = i + di, b = j + dj;
    if (a < 0 || b < 0 || a >= n || b >= n || reached[a + b * n]) continue;
    const x = at(a), z = at(b);
    if (world.blocked(x, z, fromY, agent) || !free(x, z)) continue;
    reached[a + b * n] = 1;
    queue.push(a + b * n);
   }
  }
  const hits = [];
  let cells = 0;
  for (let j = 0; j < n; j++) {
   for (let i = 0; i < n; i++) {
    if (!reached[i + j * n]) continue;
    cells += 1;
    const x = at(i), z = at(j), y = world.height(x, z);
    if (Math.hypot(world.height(x + 0.25, z) - world.height(x - 0.25, z), world.height(x, z + 0.25) - world.height(x, z - 0.25)) / 0.5 > 1.25) continue;
    for (const [dx, dz] of COLUMN) {
     from.set(x + dx, y + high, z + dz);
     ray.set(from, down);
     ray.far = high - low;
     const hit = ray.intersectObjects(targets, false)[0];
     if (hit) { hits.push({ x: +x.toFixed(2), z: +z.toFixed(2), label: label(hit.object), id: hit.object.id, instance: hit.instanceId ?? -1 }); break; }
    }
   }
  }
  return { cells, hits };
 },

 // Los sólidos de verdad, triángulo a triángulo, en celdas de pocos centímetros y por capas de altura sobre el suelo:
 // un rayo hacia abajo no ve una pared vertical, y el cuerpo de Woody tumbado se mide contra todo lo que hay a su altura
 voxels(ids, { name = "solid", cell = 0.05, top = 1.92, low = 0.05, extent = 52 } = {}) {
  const world = w.world();
  const set = new Set(ids), layer = top / 32, wide = Math.ceil((extent * 2) / cell);
  const grid = new Map(), labels = [], owner = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const mark = (name) => {
   const rel = p.y - world.height(p.x, p.z);
   if (rel < low || rel >= top || Math.abs(p.x) >= extent || Math.abs(p.z) >= extent) return;
   const key = Math.floor((p.x + extent) / cell) + Math.floor((p.z + extent) / cell) * wide;
   grid.set(key, (grid.get(key) ?? 0) | (1 << Math.floor(rel / layer)));
   if (!owner.has(key)) owner.set(key, name);
  };
  const fill = (mesh, transform, name) => {
   const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
   const count = index ? index.count : position.count;
   for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(transform);
    b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(transform);
    c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(transform);
    const steps = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (cell * 0.6)));
    for (let u = 0; u <= steps; u++) {
     for (let v = 0; v <= steps - u; v++) {
      p.copy(a).addScaledVector(b.clone().sub(a), u / steps).addScaledVector(c.clone().sub(a), v / steps);
      mark(name);
     }
    }
   }
  };
  w.scene.traverse((o) => {
   if (!o.isMesh || !set.has(o.id)) return;
   const name = labels.push(label(o)) - 1;
   if (!o.isInstancedMesh) return fill(o, o.matrixWorld, name);
   for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, matrix);
    fill(o, matrix.premultiply(o.matrixWorld), name);
   }
  });
  this[name] = { grid, owner, labels, cell, layer, top, low, extent, wide, ids };
  return { cells: grid.size, meshes: labels.length };
 }, // Lo que un rayo hacia abajo no ve: paredes verticales, postes y tableros. Una celda cuenta si el sólido ocupa en ella al menos `tall` de alto
 uprights(name, { cell = 0.15, low = 0.25, high = 1.4, extent = 51 } = {}) {
  const set = this[name], cells = new Set();
  let slab = 0;
  for (let i = Math.ceil(low / set.layer); i < Math.floor(high / set.layer); i++) slab |= 1 << i;
  for (const [key, column] of set.grid) {
   if (!(column & slab)) continue;
   const x = (key % set.wide) * set.cell - set.extent + set.cell / 2, z = Math.floor(key / set.wide) * set.cell - set.extent + set.cell / 2;
   cells.add(`${Math.round((x + extent) / cell)},${Math.round((z + extent) / cell)}`);
  }
  return [...cells].map((one) => one.split(",").map(Number));
 }, // Qué capas de un metro ocupa cada metro cuadrado, de `from` hacia arriba, a partir de un mapa fino de sólidos
 overhead(name, { from = 0.5, half = 52, wide = 104 } = {}) {
  const set = this[name], cells = new Map();
  for (const [key, column] of set.grid) {
   const x = (key % set.wide) * set.cell - set.extent, z = Math.floor(key / set.wide) * set.cell - set.extent;
   const index = Math.floor(x + half) + Math.floor(z + half) * wide;
   let mask = cells.get(index) ?? 0;
   for (let bit = 0; bit < 32; bit++) {
    if (!(column & (1 << bit))) continue;
    for (const edge of [bit * set.layer, (bit + 1) * set.layer - 1e-6]) {
     const layer = Math.floor(edge - from);
     if (layer >= 0 && layer < 8) mask |= 1 << layer;
    }
   }
   if (mask) cells.set(index, mask);
  }
  return [...cells].sort((a, b) => a[0] - b[0]).map(([index, mask]) => `${index.toString(36)}.${mask.toString(36)}`).join(" ");
 },
 // Qué sólido hay en ese punto, o null
 solidAt(x, y, z, name = "solid") {
  const { grid, owner, labels, cell, layer, top, low, extent, wide } = this[name];
  const column = grid.get(Math.floor((x + extent) / cell) + Math.floor((z + extent) / cell) * wide);
  if (!column) return null;
  const rel = y - w.world().height(x, z);
  if (rel < low || rel >= top) return null;
  const key = Math.floor((x + extent) / cell) + Math.floor((z + extent) / cell) * wide;
  return column & (1 << Math.floor(rel / layer)) ? labels[owner.get(key)] : null;
 },
 // La piel de Woody tal como está posado, en puntos separados unos centímetros y medidos desde sus patas
 audit: (options) => import("./bodyAudit.js").then((module) => module.audit(options)),
 body(cell = 0.04) {
  const origin = w.woody.position, v = new THREE.Vector3(), seen = new Set(), points = [];
  w.woodyBody.updateMatrixWorld(true);
  w.woodyBody.traverse((mesh) => {
   if (!mesh.isSkinnedMesh) return;
   mesh.skeleton.update();
   for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(origin);
    const key = `${Math.round(v.x / cell)},${Math.round(v.y / cell)},${Math.round(v.z / cell)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    points.push([+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]);
   }
  });
  return points;
 },
 // Cuánta piel de Woody, tal como está ahora mismo, queda dentro de cada sólido
 bodyThrough() {
  const origin = w.woody.position, found = new Map();
  for (const [x, y, z] of this.body(0.06)) {
   const name = this.solidAt(origin.x + x, origin.y + y, origin.z + z);
   if (name) found.set(name, (found.get(name) ?? 0) + 1);
  }
  return [...found];
 },

 meshes() {
  const list = [];
  w.scene.traverseVisible((o) => {
   if (!o.isMesh) return;
   if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
   const box = new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
   list.push({ label: label(o), id: o.id, instances: o.isInstancedMesh ? o.count : 0, vertices: o.geometry.attributes.position?.count ?? 0, skinned: !!o.isSkinnedMesh, box: [...box.min.toArray(), ...box.max.toArray()].map((v) => +v.toFixed(1)), material: o.material?.name || o.material?.type });
  });
  return list;
 },
 cast(a, b, ids) {
  const targets = (this._cache ??= new Map());
  const key = ids.join(",");
  if (!targets.has(key)) {
   const set = new Set(ids), found = [];
   w.scene.traverse((o) => { if (o.isMesh && set.has(o.id)) found.push(o); });
   targets.set(key, found);
  }
  from.set(...a);
  dir.set(...b).sub(from);
  const far = dir.length();
  ray.set(from, dir.normalize());
  ray.far = far;
  const hit = ray.intersectObjects(targets.get(key), false)[0];
  return hit ? { label: label(hit.object), id: hit.object.id, instance: hit.instanceId ?? -1, x: hit.point.x, y: hit.point.y, z: hit.point.z, d: hit.distance } : null;
 },
};
