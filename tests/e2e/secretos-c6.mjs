import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { open, check, wait } from "./common.mjs";
import { TANABATA_TALE } from "../../src/content/garden.js";
import { SECRET_HINTS } from "../../src/content/woody.js";
import { GARDEN, PROJECT_CABINS, SEA, WELL, cabinParts } from "../../src/worlds/living/layout.js";

const VIEWS = {
 ancho: { viewport: { width: 1920, height: 800 } },
 movil: { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
};
const [name = "ancho", only] = process.argv.slice(2);
const view = VIEWS[name];
const shot = (t, what) => t.shot(`c6-${name}-${what}`);

async function start({ keep = false, query = "" } = {}) {
 const t = await open({ ...view, query, prepare: keep ? (page) => page.evaluateOnNewDocument(() => sessionStorage.setItem("e2e-conservar", "1")) : undefined });
 await enter(t);
 return t;
}
async function enter(t) {
 if (view.mobile) await t.page.tap(".overlay__enter");
 else await t.page.click(".overlay__enter");
 await t.page.waitForFunction(() => window.__world.rig.intro === 0, { timeout: 20000 });
 await wait(1500);
}
const use = async (t) => {
 if (!view.mobile) return t.page.keyboard.press("KeyE");
 await t.page.waitForSelector(".touch__action", { timeout: 4000 }).catch(() => {});
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};
const unlocked = (t, id) => t.evaluate((id) => Boolean(JSON.parse(localStorage.getItem("planeta-logros") ?? "{}").unlocked?.[id]), id);
const focus = (t, at, { distance = 0.5, tilt = 0.3, lift = 1, yaw = 0 } = {}) => t.evaluate((at, distance, tilt, lift, yaw) => Object.assign(window.__world.rig, { focus: { x: at.x, y: at.y ?? 0.5, z: at.z }, distance, tilt, lift, yaw }), at, distance, tilt, lift, yaw);
const release = (t) => t.evaluate(() => (window.__world.rig.focus = null));

async function well() {
 const t = await start();
 await t.put(WELL.x + 0.5, WELL.z + 3.6, { withWoody: false, settle: 5500 });
 await shot(t, "pozo");
 await focus(t, { x: WELL.x, y: 1.2, z: WELL.z }, { distance: view.mobile ? 0.7 : 0.5, tilt: 0, lift: 0.45, yaw: 0 });
 await wait(2200);
 await shot(t, "pozo-de-frente");
 await t.done();
}

// A ras de suelo, donde había algo en el aire: rocas en cuesta, la esfera armilar junto al río, estrellas de mar y cajas
const GROUNDED = [
 ["rocas-en-cuesta", { x: -3.4, z: -35.2 }, 2.5, 0.6],
 ["rocas-del-rio-y-esfera", { x: 13.9, z: -25.8 }, 0.4, 0.3],
 ["estrella-de-mar", { x: 35.1, z: 29.4 }, 2.2, 0.3],
 ["caja", { x: -23.3, z: -13.5 }, -0.6, 0.3],
];
async function stones() {
 const t = await start();
 for (const [what, at, yaw, distance] of GROUNDED) {
  await t.put(at.x + Math.sin(yaw) * 4, at.z + Math.cos(yaw) * 4, { withWoody: false, settle: 1200 });
  const y = await t.evaluate((at) => window.__world.world().height(at.x, at.z), at);
  await focus(t, { ...at, y: y + 0.3 }, { distance: view.mobile ? distance * 1.4 : distance, tilt: 0.12, yaw });
  await wait(2500);
  await shot(t, `apoyo-${what}`);
 }
 await release(t);
 await t.done();
}

// Woody esperando junto a cada tipo de farola, poste y cartel de los tres mundos, con los colisionadores pintados
const KINDS = {
 living: ["farola", "farola de la plaza", "poste de PROYECTOS", "poste de contacto", "cartel del concurso de triples", "tablón de triples", "farol japonés"],
 twisted: ["farola doblada", "farolillo", "farolillo de papel", "baliza", "farol del invernadero"],
 cosmic: ["terminal de GitHub"],
};
async function colliders() {
 for (const [world, kinds] of Object.entries(KINDS)) {
  const t = await start({ query: `?debug=colisiones${world === "living" ? "" : `&world=${world}`}` });
  const spots = await t.evaluate((kinds) => {
   const w = window.__world, out = {};
   for (const one of w.probe.meshes()) {
    const kind = kinds.find((k) => one.label === k || one.label.startsWith(`${k}/`) || one.label.endsWith(`/${k}`));
    if (!kind || out[kind]) continue;
    const mesh = w.scene.getObjectById(one.id);
    if (mesh.isInstancedMesh) {
     const m = new mesh.matrixWorld.constructor(), p = new mesh.position.constructor();
     mesh.getMatrixAt(0, m);
     p.setFromMatrixPosition(m.premultiply(mesh.matrixWorld));
     out[kind] = { x: p.x, z: p.z };
    } else out[kind] = { x: (one.box[0] + one.box[3]) / 2, z: (one.box[2] + one.box[5]) / 2 };
   }
   return kinds.filter((kind) => out[kind]).map((kind) => [kind, out[kind]]);
  }, kinds);
  if (world === "living") spots.splice(3, 0, ["cartel de proyecto", cabinParts(PROJECT_CABINS[1]).stand]);
  check(spots.length === kinds.length + (world === "living" ? 1 : 0), `${world}: están todos los tipos de farola, poste y cartel (${spots.map(([kind]) => kind).join(", ")})`);
  for (const [kind, spot] of spots) {
   await t.evaluate((spot) => {
    const w = window.__world, world = w.world(), away = Math.atan2(world.spawn.z - spot.z, world.spawn.x - spot.x);
    const px = spot.x + Math.cos(away) * 2.6, pz = spot.z + Math.sin(away) * 2.6;
    w.player.position.set(px, world.height(px, pz), pz);
    w.woody.position.set(spot.x + Math.cos(away) * 0.6, world.height(spot.x, spot.z), spot.z + Math.sin(away) * 0.6);
    w.woody.post = { x: spot.x, z: spot.z, look: { x: px, y: 0, z: pz } };
    Object.assign(w.woodyBrain, { velocity: { x: 0, z: 0 }, posture: "stand", rest: 0, postFor: null, restSpot: null, detour: null, trail: [] });
   }, spot);
   await focus(t, { x: spot.x, y: 0.6, z: spot.z }, { distance: view.mobile ? 0.75 : 0.6, tilt: 0.5 });
   await wait(4500);
   await shot(t, `colisiones-${world}-${kind.replace(/[ /]/g, "-")}`);
   await t.evaluate(() => (window.__world.woody.post = null));
  }
  await release(t);
  await t.done();
 }
}

async function shore() {
 const t = await start({ keep: true });
 const phase = () => t.evaluate(() => window.__world.shoreWalk.phase);
 check((await phase()) === "hidden", "antes de tocar las estrellas el cofre no está");
 const first = SEA.stars[0];
 await t.put(first.x + 1.2, first.z + 1.6, { withWoody: true, settle: 1500 });
 await shot(t, "estrella-varada");
 for (const [i, star] of [...SEA.stars.entries()].reverse()) {
  await t.put(star.x + 0.9, star.z + 0.9, { withWoody: true, settle: 900 });
  await use(t);
  await wait(i === 0 ? 300 : 1400);
  if (i === 0) await shot(t, "estrella-al-mar");
 }
 await wait(1500);
 check((await phase()) === "revealed", "al devolver las tres estrellas al mar, en cualquier orden, baja la marea y sale el cofre");
 await t.put(SEA.chest.x + 4.5, SEA.chest.z - 1.5, { withWoody: true, settle: 1200 });
 await shot(t, "marea-baja");
 await wait(3500);
 await shot(t, "cofre");
 await t.put(SEA.chest.x + 1.4, SEA.chest.z + 0.4, { withWoody: true, settle: 600 });
 await use(t);
 await wait(450);
 await shot(t, "cofre-abierto");
 await wait(900);
 check(await unlocked(t, "paseo-por-la-orilla"), "con la E (o el botón en móvil) se abre el cofre y da «Paseo por la orilla»");
 await shot(t, "logro-orilla");
 await t.page.reload({ waitUntil: "load" });
 await t.page.waitForFunction(() => !document.querySelector("#loader") && !document.querySelector(".overlay__enter")?.disabled, { timeout: 40000 });
 await wait(400);
 await enter(t);
 check((await phase()) === "open", "al volver, el cofre sigue abierto");
 await t.done();
}

async function bench() {
 const t = await start();
 const at = await t.evaluate(() => window.__world.bench.at);
 await t.put(at.x + 0.6, at.z + 1.2, { withWoody: true, settle: 1500 });
 await t.evaluate(() => window.__world.bench.sit());
 await wait(1500);
 const playing = await t.evaluate(() => window.__world.bench.jukebox.playing);
 check(Boolean(playing), `al sentarse suena la gramola (${playing})`);
 await wait(7500);
 await shot(t, "banco");
 const posture = await t.evaluate(() => window.__world.woodyBrain.posture);
 check(posture === "sit", `Woody se sienta delante del banco (${posture})`);
 await t.evaluate(() => window.__world.bench.stand());
 await wait(1500);
 check(!(await t.evaluate(() => window.__world.bench.jukebox.playing)), "al levantarse la gramola se para");
 await t.evaluate(() => window.__world.bench.sit());
 await wait(1200);
 const next = await t.evaluate(() => window.__world.bench.jukebox.playing);
 check(next && next !== playing, `al volver a sentarse suena la pista siguiente (${next})`);
 await t.evaluate(() => window.__world.bench.stand());
 await wait(1200);
 await t.done();
}

// Voz de prueba: cada frase del cuento dicha por el sistema, con 0,7 s entre frases, para saber de antemano dónde empieza cada una
function narrationFixture(sentences) {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tanabata-"));
 const chunks = [], starts = [];
 let rate = 22050, length = 0;
 const silence = (seconds) => Buffer.alloc(Math.round(seconds * rate) * 2);
 sentences.forEach((sentence, i) => {
  const file = path.join(dir, `${i}.wav`);
  execFileSync("say", ["-v", "Mónica", "-r", "230", "--file-format=WAVE", "--data-format=LEI16@22050", "-o", file, sentence]);
  const wav = fs.readFileSync(file), data = wav.indexOf("data");
  rate = wav.readUInt32LE(24);
  const pcm = wav.subarray(data + 8, data + 8 + wav.readUInt32LE(data + 4));
  const gap = silence(i ? 0.7 : 0.3);
  starts.push((length + gap.length) / 2 / rate);
  chunks.push(gap, pcm);
  length += gap.length + pcm.length;
 });
 const header = Buffer.alloc(44);
 header.write("RIFF", 0);
 header.writeUInt32LE(36 + length, 4);
 header.write("WAVEfmt ", 8);
 header.writeUInt32LE(16, 16);
 header.writeUInt16LE(1, 20);
 header.writeUInt16LE(1, 22);
 header.writeUInt32LE(rate, 24);
 header.writeUInt32LE(rate * 2, 28);
 header.writeUInt16LE(2, 32);
 header.writeUInt16LE(16, 34);
 header.write("data", 36);
 header.writeUInt32LE(length, 40);
 return { audio: Buffer.concat([header, ...chunks]), starts };
}

async function tale() {
 const sentences = TANABATA_TALE.paragraphs.flatMap((one) => one.split(/(?<=[.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ])/));
 const fixture = narrationFixture(sentences);
 const serve = async (page) => {
  await page.setRequestInterception(true);
  page.on("request", (request) => (request.url().endsWith(TANABATA_TALE.audio) ? request.respond({ status: 200, contentType: "audio/wav", body: fixture.audio }) : request.continue()));
 };
 const t = await open({ ...view, prepare: serve });
 await enter(t);
 await t.put(GARDEN.bench.x + 1.1, GARDEN.bench.z + 0.55, { withWoody: false, settle: 2500 });
 await t.page.waitForFunction(() => window.__world.audio.extraLoops().japan?.set > 0.18, { timeout: 12000 }).catch(() => {});
 check((await t.hint()) === "Leer «La leyenda de Tanabata»", `junto al banco aparece «${await t.hint()}»`);
 await use(t);
 const card = '[role="dialog"][aria-label="La leyenda de Tanabata"]';
 await t.page.waitForSelector(card, { timeout: 4000 }).catch(() => {});
 const text = await t.text(card);
 check(sentences.every((one) => text?.includes(one)), `la carta trae el cuento tal cual, en ${sentences.length} frases`);
 await t.page.waitForFunction(() => window.__world.tale?.cues, { timeout: 8000 }).catch(() => {});
 const cues = await t.evaluate(() => window.__world.tale?.cues ?? []);
 const off = cues.map((cue, i) => Math.abs(cue - fixture.starts[i]));
 check(cues.length === sentences.length && Math.max(...off) < 0.35, `los tiempos de cada frase salen del propio audio (desvío máximo ${Math.max(...off).toFixed(2)} s)`);
 await wait(1500);
 const ducked = await t.evaluate(() => window.__world.audio.extraLoops().japan?.set ?? null);
 check(ducked !== null && ducked < 0.1, `mientras suena la narración, la música del jardín baja (${ducked})`);
 await t.page.waitForFunction((at) => (window.__world.tale.at() ?? 0) > at, { timeout: 30000 }, fixture.starts[2] + 0.6);
 const reading = () => t.evaluate(() => [...document.querySelectorAll(".tale__line")].findIndex((line) => line.classList.contains("is-reading")));
 check((await reading()) === 2, `la frase que se está leyendo se resalta (${await reading()})`);
 await shot(t, "cuento-resaltado");
 const toggle = () => (view.mobile ? t.page.tap(".tale__play") : t.page.click(".tale__play"));
 await toggle();
 const pausedAt = await t.evaluate(() => document.querySelector(".tale__play").textContent);
 const held = await reading();
 await wait(2500);
 check(pausedAt === "Seguir" && (await reading()) === held && (await t.evaluate(() => window.__world.tale.at())) === null, "con «Pausa» se para y la frase se queda marcada");
 check((await t.evaluate(() => window.__world.audio.extraLoops().japan?.set)) > 0.18, "en pausa, la música del jardín vuelve");
 await toggle();
 await wait(900);
 check((await t.evaluate(() => window.__world.tale.at())) > fixture.starts[2], "con «Seguir» continúa donde estaba");
 await t.page.keyboard.press("KeyM");
 await wait(300);
 check((await t.evaluate(() => window.__world.audio.master())) < 0.01, "el botón de silencio general también la calla");
 await t.page.keyboard.press("KeyM");
 if (view.mobile) await t.page.tap(".cartel__close");
 else await t.page.keyboard.press("Escape");
 await t.page.waitForSelector(card, { hidden: true });
 await wait(1500);
 check((await t.evaluate(() => window.__world.tale.at())) === null && (await t.evaluate(() => window.__world.audio.extraLoops().japan?.set)) > 0.18, "al cerrar la carta, la narración se para y vuelve la música");
 await t.done();
}

async function silentTale() {
 const t = await start();
 await t.put(GARDEN.bench.x + 1.1, GARDEN.bench.z + 0.55, { withWoody: false, settle: 1200 });
 await use(t);
 await wait(2500);
 const state = await t.evaluate(() => ({ lines: document.querySelectorAll(".tale__line").length, button: Boolean(document.querySelector(".tale__play")) }));
 check(state.lines > 0 && !state.button && !t.logs.length, `sin el audio, la carta se lee igual, sin botón ni avisos (${t.logs.length} avisos)`);
 await t.done();
}

async function garden() {
 const t = await start({ keep: true });
 await t.moment("night", 4000);
 const lamps = GARDEN.lamps.map(([x, z]) => ({ x, z }));
 const look = async () => {
  await t.put(GARDEN.x - 4.5, GARDEN.z + 7.5, { withWoody: true, settle: 300 });
  await focus(t, { x: GARDEN.pond.x, y: 1.4, z: GARDEN.pond.z }, { distance: view.mobile ? 1 : 0.72, tilt: 0.22 });
 };
 await look();
 await wait(2500);
 await shot(t, "jardin-noche-apagado");
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === 0, "de noche los faroles del jardín están apagados");
 await release(t);
 for (const lamp of lamps) {
  const side = Math.atan2(lamp.z - GARDEN.pond.z, lamp.x - GARDEN.pond.x);
  await t.put(lamp.x + Math.cos(side) * 1.1, lamp.z + Math.sin(side) * 1.1, { withWoody: false, settle: 700 });
  await use(t);
  await wait(500);
 }
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === lamps.length, "con la E se encienden uno a uno");
 check(await unlocked(t, "noche-de-tanabata"), "al encender el último se gana «Noche de Tanabata»");
 await look();
 const since = () => t.evaluate(() => window.__world.gardenLanterns.now - window.__world.gardenLanterns.finale);
 for (const [moment, name] of [[4.5, "rio-de-estrellas"], [8.8, "urracas"], [16, "encuentro"]]) {
  await t.page.waitForFunction((moment) => window.__world.gardenLanterns.now - window.__world.gardenLanterns.finale > moment, { timeout: 30000 }, moment);
  await shot(t, `tanabata-${name}`);
 }
 const koi = await t.evaluate(() => window.__world.scene.getObjectByName("koi").count);
 check((await since()) > 15 && koi > 0, "el río de estrellas, la bandada y el encuentro se suceden sin cortes");
 await t.moment("day", 4000);
 check((await t.evaluate(() => window.__world.gardenLanterns.lit.size)) === 0 && (await unlocked(t, "noche-de-tanabata")), "de día se apagan, pero el logro queda");
 check(!(await t.evaluate(() => window.__world.scene.getObjectByName("río de estrellas").visible)), "y de día el río de estrellas se va");
 await t.done();
}

// Al acariciar a Woody suelta pistas de los secretos que faltan, primero los del mundo en el que estás
async function hints() {
 const t = await start();
 const said = [];
 for (let i = 0; i < 2; i++) {
  await t.put(2, 38, { withWoody: true, settle: 1800 });
  await t.page.waitForFunction(() => !window.__world.ui3d.speech, { timeout: 15000 }).catch(() => {});
  await use(t);
  await t.page.waitForFunction(() => window.__world.ui3d.speech, { timeout: 6000 }).catch(() => {});
  said.push(await t.speech());
  if (i > 0) continue;
  await wait(1400);
  const box = await t.evaluate(() => window.__world.ui3d.speech?.screen ?? null);
  check(box && box.left >= -1 && box.right <= 1 && box.top <= 1, "el bocadillo de la pista cabe en la pantalla");
  await shot(t, "woody-pista");
 }
 const living = Object.values(SECRET_HINTS).filter((one) => one.world === "living").map((one) => one.line);
 check(said.every((line) => living.includes(line)) && said[0] !== said[1], `acariciado, Woody da pistas del mundo en el que estás y no repite: «${said.join("» · «")}»`);
 await t.done();
}

const PARTS = { well, stones, colliders, shore, bench, tale, silentTale, garden, hints };
for (const [part, run] of Object.entries(PARTS)) if (!only || only === part) await run();
