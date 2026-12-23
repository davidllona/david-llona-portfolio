import { open, check, wait } from "./common.mjs";

// La portada: el botón de aterrizar no hace esperar a la consola. «movil» lo hace con el dedo
const mobile = process.argv[2] === "movil";
const view = mobile ? { mobile: true, viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } } : {};
const shown = (t) => t.evaluate(() => document.querySelector(".intro__land")?.classList.contains("intro__land--shown") ?? false);
const written = (t) => t.evaluate(() => [...document.querySelectorAll(".console__value")].map((one) => one.textContent).join("|"));
const landed = (t) => t.evaluate(() => window.__world.rig.introTarget === 0);

const t = await open(view);
check(!(await shown(t)), "recién abierta, la consola aún se está escribiendo y el botón no ha salido");
if (mobile) await t.page.touchscreen.tap(200, 700);
else await t.page.keyboard.press("KeyK");
await wait(120);
const full = await written(t);
check((await shown(t)) && /listo para aterrizar$/.test(full), `${mobile ? "un toque" : "una tecla cualquiera"} termina de escribir y saca el botón (${full})`);
check(!(await landed(t)), "y eso solo no aterriza");

if (!mobile) {
 await t.page.focus(".intro__quick");
 await t.page.evaluate(() => document.querySelector(".intro__quick").addEventListener("click", (event) => event.preventDefault()));
 await t.page.keyboard.press("Enter");
 await wait(200);
 check(!(await landed(t)), "Intro con el foco en el enlace de la versión rápida no aterriza");
 await t.page.focus(".intro__toggle");
 await t.page.keyboard.press("Enter");
 await wait(200);
 check(!(await landed(t)) && (await t.evaluate(() => !!document.querySelector("#intro-controles"))), "ni con el foco en «Ver controles»: abre los controles");
 await t.page.evaluate(() => document.activeElement.blur());
 await t.page.keyboard.press("Enter");
} else {
 await t.page.tap(".intro__land");
}
await wait(300);
check(await landed(t), mobile ? "al tocar el botón aterriza" : "Intro sin foco en nada aterriza");

await t.evaluate(() => sessionStorage.setItem("e2e-conservar", "1"));
await t.page.reload({ waitUntil: "load" });
await t.page.waitForFunction(() => !document.querySelector("#loader") && document.querySelector(".intro__land"), { timeout: 90000 });
check((await shown(t)) && (await written(t)) === full, "quien vuelve encuentra la consola ya escrita y el botón puesto");
await t.done();
