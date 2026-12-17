// Piloto de pruebas del circuito: sigue la línea media, frena antes de las curvas cerradas y escribe en los mandos táctiles, que son analógicos.
// Con pilot.kick = { at, ms } tira del freno de mano al pasar por el metro «at» de la pista y entra en la curva sin frenar, para derrapar
export function installPilot(t) {
 return t.evaluate(async () => {
  const T = await import("/src/worlds/cosmic/circuit/track.js");
  const { race } = await import("/src/worlds/cosmic/circuit/state.js");
  const { events } = await import("/src/experience/state.js");
  const pilot = { on: false, grip: 11, laps: [], kick: null };
  events.addEventListener("circuit", (event) => event.detail?.type === "lap" && pilot.laps.push(event.detail.time));
  let hint = null, pulled = null;
  const tick = () => {
   if (pilot.on && race.car) {
    const p = race.car.position, q = race.car.quaternion, speed = race.hud.speed / 3.6;
    // Tras dejar el coche en otro sitio la pista de la última vez ya no sirve: lejos de la línea se busca en toda la vuelta
    let near = T.nearest(p.x, p.z, hint);
    if (near.distance > T.HALF * 2) near = T.nearest(p.x, p.z);
    hint = near.s;
    const aim = T.sampleAt(near.s + 4 + speed * 0.35);
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    const error = Math.atan2(Math.sin(Math.atan2(aim.x - p.x, aim.z - p.z) - heading), Math.cos(Math.atan2(aim.x - p.x, aim.z - p.z) - heading));
    let bend = 0;
    for (let k = 4; k < 30; k += 2) bend = Math.max(bend, Math.abs(T.sampleAt(near.s + k + speed * 0.4).curve));
    const kick = pilot.kick, late = kick && near.s > kick.at - 30 && near.s < kick.at + 30;
    if (!late) pulled = null;
    else if (pulled === null && near.s > kick.at) pulled = performance.now();
    const pulling = pulled !== null && performance.now() - pulled < kick.ms;
    const limit = late ? kick.speed : Math.min(34, Math.sqrt(pilot.grip / Math.max(bend, 1e-3)));
    // El rumbo crece hacia la izquierda de la marcha y el volante va con la derecha en positivo
    const steer = pulling ? -Math.sign(T.sampleAt(kick.at + 8).curve) : Math.max(-1, Math.min(1, -error * 2.2));
    Object.assign(race.touch, { steer, throttle: !pulling && speed < limit, brake: speed > limit + 2, handbrake: pulling });
   }
   requestAnimationFrame(tick);
  };
  tick();
  window.__piloto = pilot;
 });
}

export function steerPilot(t, on) {
 return t.evaluate(async (on) => {
  window.__piloto.on = on;
  if (!on) Object.assign((await import("/src/worlds/cosmic/circuit/state.js")).race.touch, { steer: 0, throttle: false, brake: false, handbrake: false });
 }, on);
}

// Deja el coche en un punto y rumbo, parado o ya lanzado, y la cámara salta detrás sin barrido
export function placeCar(t, spot) {
 return t.evaluate((spot) => {
  const { sim, run } = window.__world.circuit, speed = spot.speed ?? 0;
  sim.place(spot);
  sim.car.body.setLinvel({ x: Math.sin(spot.heading) * speed, y: 0, z: Math.cos(spot.heading) * speed }, true);
  const at = sim.car.body.translation();
  run.pose.from.set(at.x, at.y, at.z);
  run.pose.to.copy(run.pose.from);
  run.eye = null;
 }, spot);
}

export function pressFor(t, keys, ms) {
 return t.evaluate(async ({ keys, ms }) => {
  const { race } = await import("/src/worlds/cosmic/circuit/state.js");
  Object.assign(race.touch, keys);
  await new Promise((resolve) => setTimeout(resolve, ms));
 }, { keys, ms });
}
