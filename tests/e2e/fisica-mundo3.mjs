import { open, check, wait } from "./common.mjs";

// Revisión de física del mundo 3: node fisica-mundo3.mjs [embestidas [expresión regular sobre el obstáculo] | woody | objetos]
// Hay cientos: se pasan por trozos, p. ej. «embestidas "^\S+ 1\d\d "» o «embestidas "^hueco.*\(-3"»
// Embestidas: cada obstáculo andando, corriendo y saltando; woody: un paseo por todas las zonas con Woody detrás; objetos: palomitas y naranjas
const [section, only] = process.argv.slice(2);
const runs = (name) => !section || section === name;
const t = await open({ query: "?world=cosmic" });
await t.enter();
await t.evaluate(async () => {
 window.__collision = await import("/src/worlds/collision.js");
 window.__layout = await import("/src/worlds/cosmic/layout.js");
 window.__brain = await import("/src/characters/WoodyBrain.js");
 // Posición de una instancia en el mundo, sin depender de una copia de three en la prueba
 window.__instanceAt = (mesh, i) => {
  mesh.updateMatrixWorld();
  const a = mesh.instanceMatrix.array, w = mesh.matrixWorld.elements, x = a[i * 16 + 12], y = a[i * 16 + 13], z = a[i * 16 + 14];
  return { shown: a[i * 16] !== 0, x: w[0] * x + w[4] * y + w[8] * z + w[12], y: w[1] * x + w[5] * y + w[9] * z + w[13], z: w[2] * x + w[6] * y + w[10] * z + w[14] };
 };
});

function planCrashes() {
 return t.evaluate(() => {
  const world = window.__world.world(), { distanceTo, PLAYER_RADIUS } = window.__collision;
  const solids = world.colliders.filter((c) => c.active !== false && !c.poly);
  const middle = (c) => (c.bx === undefined ? { x: c.x, z: c.z } : { x: (c.x + c.bx) / 2, z: (c.z + c.bz) / 2 });
  const clear = (x, z) => !world.blocked(x, z) && solids.every((c) => distanceTo(c, x, z) > c.r + PLAYER_RADIUS + 0.3);
  const plans = [];
  solids.forEach((c, index) => {
   const m = middle(c), tries = [];
   for (let k = 0; k < 12; k++) {
    const angle = (k / 12) * Math.PI * 2, dx = Math.sin(angle), dz = Math.cos(angle);
    let far = 0.2;
    while (distanceTo(c, m.x + dx * far, m.z + dz * far) < c.r + PLAYER_RADIUS + 1.8 && far < 12) far += 0.1;
    if (clear(m.x + dx * far, m.z + dz * far)) tries.push({ x: m.x + dx * far, z: m.z + dz * far, dx: -dx, dz: -dz, angle });
   }
   if (!tries.length) return;
   const across = tries.reduce((best, one) => (Math.abs(Math.cos(one.angle - tries[0].angle)) < Math.abs(Math.cos(best.angle - tries[0].angle)) ? one : best));
   const label = `${c.bx === undefined ? "círculo" : "cápsula"} ${index} (${m.x.toFixed(1)}, ${m.z.toFixed(1)}) r ${c.r.toFixed(2)}`;
   plans.push({ ...tries[0], label, mode: "corriendo y saltando" }, { ...across, label, mode: "andando" });
  });
  // Huecos más estrechos que el astronauta entre dos obstáculos: ahí puede quedarse encajado temblando
  solids.forEach((a, i) => solids.slice(i + 1).forEach((b) => {
   const ma = middle(a), mb = middle(b), gx = (ma.x + mb.x) / 2, gz = (ma.z + mb.z) / 2;
   const gap = distanceTo(a, gx, gz) - a.r + distanceTo(b, gx, gz) - b.r;
   if (gap <= 0.05 || gap >= PLAYER_RADIUS * 2) return;
   const length = Math.hypot(mb.x - ma.x, mb.z - ma.z) || 1;
   for (const side of [-1, 1]) {
    const dx = (-(mb.z - ma.z) / length) * side, dz = ((mb.x - ma.x) / length) * side;
    if (clear(gx + dx * 2.6, gz + dz * 2.6)) plans.push({ x: gx + dx * 2.6, z: gz + dz * 2.6, dx: -dx, dz: -dz, label: `hueco de ${gap.toFixed(2)} m en (${gx.toFixed(1)}, ${gz.toFixed(1)})`, mode: "corriendo" });
   }
  }));
  return plans;
 });
}

async function crash(plan) {
 await t.put(plan.x, plan.z, { withWoody: false, settle: 250 });
 return t.evaluate((plan) => new Promise((resolve) => {
  const { player, input } = window.__world, world = window.__world.world(), { distanceTo, PLAYER_RADIUS } = window.__collision;
  const solids = world.colliders.filter((c) => c.active !== false);
  const pace = plan.mode === "andando" ? 0.7 : 1;
  const r = { deepest: 0, worst: "", inside: 0, reversals: 0, leap: 0, floating: 0, escaped: 0 };
  const start = performance.now();
  let last = null, lastStep = null, contact = null, jumped = false, pressFrom = null, backAt = null, backFrom = null;
  const tick = () => {
   const now = (performance.now() - start) / 1000, p = player.position;
   // Con la gravedad baja del mundo 3 un salto dura dos segundos: solo recula ya en el suelo
   if (backAt === null && now > (contact === null ? 3.3 : 1.7) && player.grounded) backAt = now;
   const phase = backAt === null ? (now < 4 ? "push" : "done") : now < backAt + 0.6 ? "back" : "done";
   const direction = phase === "push" ? 1 : -1;
   input.stick.x = plan.dx * pace * direction;
   input.stick.y = plan.dz * pace * direction;
   let deepest = 0;
   for (const c of solids) {
    const gap = distanceTo(c, p.x, p.z) - c.r - PLAYER_RADIUS;
    deepest = Math.min(deepest, gap);
    if (gap < r.deepest) {
     r.deepest = gap;
     r.worst = `${c.bx === undefined ? "círculo" : "cápsula"} (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`;
    }
    if (gap < 0.03 && contact === null) contact = now;
   }
   if (deepest < -0.02) r.inside += 1;
   if (contact !== null && !jumped && plan.mode.includes("saltando")) {
    input.jumpQueued = true;
    jumped = true;
   }
   if (contact !== null && pressFrom === null) pressFrom = now + 0.25;
   if (last) {
    const step = { x: p.x - last.x, z: p.z - last.z };
    r.leap = Math.max(r.leap, Math.hypot(step.x, step.z));
    if (phase === "push" && pressFrom !== null && now > pressFrom && lastStep && Math.hypot(step.x, step.z) > 0.004 && step.x * lastStep.x + step.z * lastStep.z < 0) r.reversals += 1;
    lastStep = step;
   }
   if (player.grounded && p.y - world.height(p.x, p.z) > 0.03) r.floating += 1;
   last = { x: p.x, z: p.z };
   if (phase === "back" && !backFrom) {
    backFrom = { x: p.x, z: p.z };
    r.edge = [0.1, 0.3, 0.6, 1].some((far) => world.blocked(p.x + plan.dx * far, p.z + plan.dz * far));
   }
   if (phase !== "done") return requestAnimationFrame(tick);
   r.escaped = backFrom ? Math.hypot(p.x - backFrom.x, p.z - backFrom.z) : 0;
   // En el borde del planeta el camino de vuelta puede estar cerrado; encajado es no poder salir por ningún lado
   r.wayOut = Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2).some((angle) => {
    const at = { x: p.x, y: p.y, z: p.z };
    for (let i = 0; i < 40; i++) window.__collision.moveAgent(world, at, Math.sin(angle) * 0.05, Math.cos(angle) * 0.05);
    return Math.hypot(at.x - p.x, at.z - p.z) > 1;
   });
   r.touched = contact !== null;
   input.stick.x = input.stick.y = 0;
   resolve(r);
  };
  requestAnimationFrame(tick);
 }), plan);
}

if (runs("embestidas")) {
 const plans = (await planCrashes()).filter((plan) => !only || new RegExp(only).test(plan.label));
 const problems = [];
 for (const plan of plans) {
  const r = await crash(plan);
  const issues = [];
  if (r.deepest < -0.02) issues.push(`se mete ${(-r.deepest).toFixed(2)} m en ${r.worst} durante ${r.inside} fotogramas`);
  if (r.reversals > 3) issues.push(`tiembla (${r.reversals} vaivenes)`);
  if (r.leap > 0.4) issues.push(`salto de ${r.leap.toFixed(2)} m en un fotograma`);
  if (r.floating > 2) issues.push(`flota ${r.floating} fotogramas`);
  if (r.escaped < 0.5 && !r.wayOut) issues.push(`se queda encajado (${r.escaped.toFixed(2)} m)`);
  if (!r.touched && !r.edge) issues.push("no llega a tocarlo");
  if (issues.length) problems.push(`${plan.label} · ${plan.mode} desde (${plan.x.toFixed(1)}, ${plan.z.toFixed(1)}): ${issues.join(", ")}`);
 }
 check(problems.length === 0, `el astronauta choca bien contra todo: ${plans.length} embestidas, ${problems.length} con problemas`);
 for (const one of problems) console.log(`     ${one}`);
}

// El paseo sigue el grafo de la guía de Woody, que une todas las zonas por caminos despejados
const TOUR = ["cohete", "lab-sendero", "lab-plaza-sur", "lab-plaza-oeste", "lab-autocine-paso", "lab-autocine", "lab-autocine-paso", "lab-plaza-oeste", "lab-plaza-norte", "lab-nucleo", "lab-oeste", "lab-dosia", "lab-oeste", "lab-epidos", "lab-norte", "lab-antena", "lab-norte", "lab-chuchometro", "lab-este", "lab-viajes", "lab-este", "lab-nucleo", "lab-plaza-norte", "lab-plaza-este", "lab-recreativos", "lab-plaza-este", "lab-plaza-sur", "cohete"];

if (runs("woody")) {
 const start = await t.evaluate((first) => window.__world.world().guide.nodes[first], TOUR[0]);
 await t.put(start[0], start[1], { settle: 1500 });
 const r = await t.evaluate((tour) => new Promise((resolve) => {
  const { player, woody, woodyBrain } = window.__world, world = window.__world.world(), { distanceTo } = window.__collision, { WOODY_RADIUS } = window.__brain;
  const r = { inside: 0, worst: "", deepest: 0, floating: 0, leaps: [], far: 0, farthest: 0, blocked: [], legs: 0 };
  let leg = 0, legStart = performance.now(), lastWoody = null, farSince = null, pause = 0;
  const go = () => {
   const [x, z] = world.guide.nodes[tour[leg]];
   player.auto = { x, z };
   legStart = performance.now();
  };
  go();
  const tick = () => {
   const now = performance.now(), w = woody.position, p = player.position;
   if (!player.auto && pause === 0) pause = now + 1200;
   if (!player.auto && now > pause) {
    leg += 1;
    pause = 0;
    if (leg >= tour.length) return resolve(r);
    r.legs += 1;
    go();
   }
   if (player.auto && now - legStart > 9000) {
    r.blocked.push(tour[leg]);
    player.position.set(player.auto.x, world.height(player.auto.x, player.auto.z), player.auto.z);
    player.auto = null;
   }
   let deepest = 0, worst = null;
   for (const c of world.colliders) {
    if (c.active === false) continue;
    const gap = distanceTo(c, w.x, w.z) - c.r - WOODY_RADIUS;
    if (gap < deepest) [deepest, worst] = [gap, c];
   }
   if (deepest < -0.05) {
    r.inside += 1;
    if (deepest < r.deepest) [r.deepest, r.worst] = [deepest, `(${worst.x.toFixed(1)}, ${worst.z.toFixed(1)}) r ${worst.r.toFixed(2)} con Woody en (${w.x.toFixed(1)}, ${w.z.toFixed(1)})`];
   }
   if (w.y - world.height(w.x, w.z) > 0.12 && w.y > world.waterLevel) r.floating += 1;
   const apart = Math.hypot(w.x - p.x, w.z - p.z);
   if (lastWoody) {
    const step = Math.hypot(w.x - lastWoody.x, w.z - lastWoody.z);
    if (step > 0.6 && lastWoody.apart < 14) r.leaps.push(`${step.toFixed(2)} m en (${w.x.toFixed(1)}, ${w.z.toFixed(1)})`);
   }
   farSince = apart > 8 ? farSince ?? now : null;
   if (farSince !== null && now - farSince > 3000) r.far += 1;
   r.farthest = Math.max(r.farthest, apart);
   lastWoody = { x: w.x, z: w.z, apart, mode: woodyBrain.mode };
   requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
 }), TOUR);
 check(r.blocked.length === 0, `el astronauta recorre las ${r.legs + 1} etapas del paseo${r.blocked.length ? ` — no llega a: ${r.blocked.join(", ")}` : ""}`);
 check(r.inside === 0, `Woody no se mete en nada durante el paseo${r.inside ? ` — ${r.inside} fotogramas, el peor ${(-r.deepest).toFixed(2)} m en ${r.worst}` : ""}`);
 check(r.floating === 0, `Woody pisa el suelo${r.floating ? ` — flota ${r.floating} fotogramas` : ""}`);
 check(r.leaps.length === 0, `Woody no da saltos raros${r.leaps.length ? ` — ${r.leaps.slice(0, 5).join(", ")}` : ""}`);
 check(r.far === 0, `Woody no se queda atrás (máximo ${r.farthest.toFixed(1)} m)`);
}

if (runs("objetos")) {
 const popcorn = await t.evaluate(() => window.__layout.POPCORN);
 await t.put(popcorn.x + 2.2, popcorn.z + 2.2, { withWoody: false, settle: 300 });
 // Woody se come las que caen: cada palomita se apunta en cuanto se para
 const kernels = await t.evaluate(() => new Promise((resolve) => {
  const mesh = window.__world.scene.getObjectByName("palomitas sueltas"), world = window.__world.world(), { distanceTo } = window.__collision;
  const last = [], landed = [], start = performance.now();
  const tick = () => {
   for (let i = 0; i < mesh.count; i++) {
    const { shown, x, y, z } = window.__instanceAt(mesh, i), before = last[i];
    last[i] = shown ? { x, y, z } : null;
    if (!shown || !before || before.y !== y || before.landed) continue;
    last[i].landed = true;
    // Los coches son una caja hueca de cuatro paredes: su planta se mira aparte
    const { CARS } = window.__layout, car = CARS.find((one) => { const dx = x - one.x, dz = z - one.z; return Math.abs(dx * Math.sin(one.turn) + dz * Math.cos(one.turn)) < 1.45 && Math.abs(dx * Math.cos(one.turn) - dz * Math.sin(one.turn)) < 0.8; });
    const inside = car ?? world.colliders.find((c) => c.active !== false && distanceTo(c, x, z) < c.r - 0.03);
    landed.push({ far: Math.hypot(x - window.__layout.POPCORN.x, z - window.__layout.POPCORN.z), x, y, z, ground: world.height(x, z), inside: inside ? `(${inside.x.toFixed(1)}, ${inside.z.toFixed(1)}) r ${inside.r.toFixed(2)}` : null });
   }
   if (performance.now() - start < 24000) requestAnimationFrame(tick);
   else resolve(landed);
  };
  requestAnimationFrame(tick);
 }));
 check(kernels.length > 4, `saltan palomitas del cubo y caen: ${kernels.length} en 24 s`);
 const floating = kernels.filter((one) => Math.abs(one.y - one.ground - 0.05) > 0.02);
 check(floating.length === 0, `todas quedan apoyadas en el suelo${floating.length ? ` — ${floating.map((one) => (one.y - one.ground).toFixed(2)).join(", ")}` : ""}`);
 const reach = kernels.map((one) => one.far);
 check(Math.min(...reach) > 0.4, `caen fuera del tablero de la mesita (0,38 m de radio): de ${Math.min(...reach).toFixed(2)} a ${Math.max(...reach).toFixed(2)} m del centro`);
 const buried = kernels.filter((one) => one.inside);
 check(buried.length === 0, `ninguna palomita cae dentro de algo sólido${buried.length ? ` — ${buried.map((one) => `(${one.x.toFixed(2)}, ${one.z.toFixed(2)}) en ${one.inside}`).join(", ")}` : ""}`);

 const bowl = await t.evaluate(() => {
  const { OFFICE, ahead } = window.__layout, spot = ahead(OFFICE, OFFICE.turn, -0.35 + 0.75, 0.55 + 0.35);
  return { x: spot.x, z: spot.z };
 });
 await t.put(bowl.x, bowl.z, { withWoody: false, settle: 900 });
 await t.page.keyboard.press("KeyE");
 const track = await t.evaluate(() => new Promise((resolve) => {
  const mesh = window.__world.scene.getObjectByName("naranjas");
  const frames = [], start = performance.now();
  const tick = () => {
   frames.push(Array.from({ length: mesh.count }, (_, i) => {
    const { x, y, z } = window.__instanceAt(mesh, i);
    return [x, y, z];
   }));
   if (performance.now() - start < 7000) requestAnimationFrame(tick);
   else resolve(frames);
  };
  requestAnimationFrame(tick);
 }));
 const office = await t.evaluate(() => {
  const { OFFICE, OFFICE_PROPS, ground } = window.__layout;
  return { ...OFFICE, base: ground(OFFICE.x, OFFICE.z), props: OFFICE_PROPS };
 });
 const end = track.at(-1), before = track.at(-31);
 const local = ([x, , z]) => ({ side: (x - office.x) * Math.cos(office.turn) - (z - office.z) * Math.sin(office.turn), front: (x - office.x) * Math.sin(office.turn) + (z - office.z) * Math.cos(office.turn) });
 const moved = Math.max(...end.map((p, i) => Math.hypot(p[0] - track[0][i][0], p[2] - track[0][i][2])));
 check(moved > 0.4, `las naranjas ruedan al darle a la E (${moved.toFixed(2)} m)`);
 const out = end.filter((p) => { const l = local(p); return Math.abs(l.side) > office.width / 2 - 0.1 || Math.abs(l.front) > office.depth / 2 - 0.1; });
 check(out.length === 0, `ninguna naranja sale del despacho${out.length ? ` — ${out.length}` : ""}`);
 const sunk = end.filter((p) => p[1] < office.base + 0.05);
 check(sunk.length === 0, `ninguna naranja se hunde en el suelo${sunk.length ? ` — ${sunk.map((p) => (p[1] - office.base).toFixed(2)).join(", ")}` : ""}`);
 const props = [["la silla", office.props.chair, 0.3], ["el gato", office.props.cat, 0.35]];
 const through = end.flatMap((p) => props.filter(([, at, r]) => Math.hypot(p[0] - at.x, p[2] - at.z) < r && p[1] < office.base + 0.45).map(([name]) => name));
 check(through.length === 0, `ninguna naranja se mete en la silla ni en el gato${through.length ? ` — ${through.join(", ")}` : ""}`);
 const still = Math.max(...end.map((p, i) => Math.hypot(p[0] - before[i][0], p[1] - before[i][1], p[2] - before[i][2])));
 check(still < 0.02, `a los siete segundos las naranjas están quietas (se mueven ${still.toFixed(3)} m en el último medio segundo)`);
}

await wait(100);
await t.done();
