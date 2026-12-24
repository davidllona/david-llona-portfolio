import { check, open, out, wait } from "./common.mjs";

const tag = process.argv[2] ?? "ahora";
const onlyShots = process.argv.includes("solo-capturas");
const { EMAIL, CONTACT_LINKS } = await import("../../src/content/contact.js");
const living = await import("../../src/worlds/living/layout.js");
const cosmic = await import("../../src/worlds/cosmic/layout.js");

const card = (t) =>
 t.evaluate(() => {
  const el = document.querySelector(".modal__card");
  if (!el) return null;
  return {
   object: [...el.classList].find((name) => name.startsWith("card--"))?.slice(6),
   title: el.querySelector(".modal__title")?.textContent,
   text: el.textContent,
   links: [...el.querySelectorAll(".modal__tags a")].map((a) => a.getAttribute("href")),
   button: el.querySelector(".modal__link")?.textContent.trim() ?? null,
   href: el.querySelector("a.modal__link")?.getAttribute("href") ?? null,
   voyage: Boolean(el.querySelector(".modal__voyage")),
  };
 });
const closeCard = async (t) => {
 await t.page.keyboard.press("Escape");
 await wait(500);
};
const menu = async (t) => {
 await t.evaluate(() => window.__world.section("Contacto"));
 await wait(700);
};
const frontView = async (t, focus, name, { yaw = 0, lift = 0.32, distance = 0.55 } = {}) => {
 await t.evaluate(
  (focus, yaw, lift, distance) => {
   Object.assign(window.__world.rig, { focus, yaw, lift, distance, tilt: 0 });
   window.__world.player.hidden = true;
  },
  focus,
  yaw,
  lift,
  distance,
 );
 await wait(1800);
 await t.page.screenshot({ path: `${out}contacto-${name}-${tag}.jpg`, type: "jpeg", quality: 88 });
 await t.evaluate(() => {
  Object.assign(window.__world.rig, { focus: null, yaw: 0, lift: 1, distance: 1 });
  window.__world.player.hidden = false;
 });
 await wait(400);
};
const PROFILES = CONTACT_LINKS.filter((one) => !one.href.startsWith("mailto:")).map((one) => one.href);

{
 const t = await open({});
 await t.enter();
 const spot = living.CONTACT.post ?? living.CONTACT;
 await t.put(spot.x, spot.z + 6, { withWoody: false, settle: 600 });
 await frontView(t, { x: living.CONTACT.x, y: 1.4, z: living.CONTACT.z + 0.5 }, "mundo1");
 if (!onlyShots) {
  await menu(t);
  const c = await card(t);
  const woody = await t.evaluate(() => window.__world.woody.guideTo);
  check(c?.object === "cartel" && c.title === "Escríbeme" && c.text.includes(EMAIL) && c.href === `mailto:${EMAIL}` && PROFILES.every((href) => c.links.includes(href)) && !c.voyage && !woody, `mundo 1: «Contacto» abre el contacto aquí mismo (cartel «${c?.title}», correo, LinkedIn y GitHub, botón «${c?.button}»), sin viaje ni guía`);
  await closeCard(t);
  const scene = await t.evaluate(() => {
   const names = [];
   window.__world.scene.traverse((node) => node.name && names.push(node.name));
   return { house: names.some((name) => /aparato de|^antena$/.test(name)), post: names.includes("poste de contacto") };
  });
  check(!scene.house && scene.post, "la casita de contacto ya no está: en su sitio, el poste de contacto");
  await t.put(spot.x, spot.z + 1.3, { withWoody: false, settle: 600 });
  check((await t.hint()) === "Contacto: The Cosmic Lab", `junto al poste: «${await t.hint()}»`);
  await t.page.keyboard.press("KeyE");
  await wait(900);
  const post = await card(t);
  check(post?.voyage && /Cosmic Lab/.test(post.button ?? "") && post.text.includes(EMAIL) && post.links.includes(`mailto:${EMAIL}`), `con la E ofrece el viaje («${post?.button}») y enseña el correo (${EMAIL})`);
  await closeCard(t);
 }
 await t.done();
}

if (!onlyShots) {
 const t = await open({ query: "?world=twisted" });
 await t.enter();
 await menu(t);
 const c = await card(t);
 check(c?.title === "Escríbeme" && c.href === `mailto:${EMAIL}` && !c.voyage, `mundo 2: «Contacto» también lo abre aquí (${c?.object}, «${c?.title}»), sin viajar`);
 await t.done();
}

{
 const t = await open({ query: "?world=cosmic" });
 await t.enter();
 const { ANTENNA, TERMINALS } = cosmic;
 await t.put(ANTENNA.x, ANTENNA.z + 7, { withWoody: false, settle: 600 });
 await frontView(t, { x: ANTENNA.x, y: 1.6, z: ANTENNA.z + 3 }, "mundo3", { distance: 1.2, lift: 0.6 });
 if (!onlyShots && TERMINALS) {
  await menu(t);
  const c = await card(t);
  check(c?.object === "maquina" && c.title === "Escríbeme" && c.href === `mailto:${EMAIL}` && PROFILES.every((href) => c.links.includes(href)) && !c.voyage, `mundo 3: «Contacto» abre la carta de máquina del contacto (${c?.links.length} enlaces y el correo)`);
  await closeCard(t);
  const count = await t.evaluate(() => window.__world.lab.quest.count());
  await t.put(ANTENNA.x, ANTENNA.z + 2.4, { withWoody: false, settle: 700 });
  check((await t.hint()) === "Envía una señal", `con ${count} máquinas encendidas, la antena: «${await t.hint()}»`);
  await t.page.keyboard.press("KeyE");
  await wait(1200);
  const signal = await card(t);
  check(signal?.object === "maquina" && signal.title === "Envía una señal" && signal.href === `mailto:${EMAIL}` && PROFILES.every((href) => signal.links.includes(href)), `abre «${signal?.title}»: carta de máquina con LinkedIn, GitHub y el botón «${signal?.button}»`);
  const copyEmail = async () => {
   await t.browser.defaultBrowserContext().overridePermissions(new URL(t.page.url()).origin, ["clipboard-read", "clipboard-write"]);
   const offer = await t.text(".modal__copy");
   await t.page.click(".modal__copy");
   await wait(300);
   const done = await t.evaluate(async () => ({ label: document.querySelector(".modal__copy")?.textContent, lit: document.querySelector(".modal__copy")?.classList.contains("is-done"), clip: await navigator.clipboard.readText().catch(() => null) }));
   return { offer, ...done };
  };
  const copied = await copyEmail();
  check(copied.offer === "Copiar email" && copied.clip === EMAIL && copied.lit && copied.label === "Email copiado", `la antena tiene «${copied.offer}»: copia ${copied.clip} y lo confirma («${copied.label}»)`);
  await t.page.screenshot({ path: `${out}antena-email-copiado.jpg`, type: "jpeg", quality: 88 });
  await closeCard(t);
  for (const spot of TERMINALS) {
   await t.put(spot.use.x, spot.use.z, { withWoody: false, settle: 600 });
   const hint = await t.hint();
   await t.page.keyboard.press("KeyE");
   await wait(1100);
   const one = await card(t);
   const href = CONTACT_LINKS.find((link) => link.label === spot.id).href;
   check(one?.object === "maquina" && one.title === spot.id && one.href === href && Boolean(one.button), `terminal de ${spot.id} («${hint}»): su carta de máquina con su botón («${one?.button}» → ${one?.href})`);
   if (spot.id === "Email") {
    const again = await copyEmail();
    check(again.clip === EMAIL && again.lit, `el terminal de Email también copia la dirección («${again.label}»)`);
   } else check(!(await t.page.$(".modal__copy")), `el terminal de ${spot.id} no lleva botón de copiar`);
   await closeCard(t);
  }
  const before = await t.evaluate(() => window.__world.signal);
  check(before.level < 0.01 && before.rings === 0, "con las máquinas apagadas la antena no hace la animación (pero funciona)");
  await t.evaluate(() => window.__world.lab.ready.forEach((id) => window.__world.lab.quest.switchOn(id)));
  const waved = await t.page.waitForFunction(() => window.__world.signal?.wave >= 0, { timeout: 20000 }).then(() => true, () => false);
  await t.page.waitForFunction(() => window.__world.lab.quest.flag("lit") && window.__world.lab.finale === null, { timeout: 20000 });
  await wait(1500);
  await t.put(ANTENNA.x, ANTENNA.z + 7, { withWoody: false, settle: 300 });
  await frontView(t, { x: ANTENNA.x, y: 1.6, z: ANTENNA.z + 3 }, "mundo3-activa", { distance: 1.2, lift: 0.6 });
  const after = await t.evaluate(() => window.__world.signal);
  check(waved && after.level > 0.9 && after.rings >= 2, `con todas encendidas, la antena se activa: ${after.rings} anillos de señal y la onda de luz por el planeta (nivel ${after.level.toFixed(2)})`);
  await t.put(ANTENNA.x, ANTENNA.z + 2.4, { withWoody: false, settle: 600 });
  await t.page.keyboard.press("KeyE");
  await wait(1200);
  check((await card(t))?.title === "Envía una señal", "y sigue abriendo «Envía una señal»");
  await closeCard(t);
  const guide = await t.evaluate(() => window.__world.world().guide.places.some((place) => place.id === "lab-antena"));
  check(guide, "Woody sabe llevar a la antena («Llévame a la antena»)");
 }
 await t.done();
}
