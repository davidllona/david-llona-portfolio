// La bienvenida del alien: se acerca, saluda, habla con bocadillos que avanzan con E y vuelve a la plaza
import { check, open, out, wait } from "./common.mjs";

const folder = process.env.E2E_SHOTS ? out : "capturas/56-mundo3-J/despues/";
const mobile = process.argv.includes("movil");
const t = await open({ mobile, welcome: true, query: "?world=cosmic" });
if (mobile) await t.page.tap(".overlay__enter").catch(() => {});
await t.enter().catch(() => {});
const visitor = () => t.evaluate(() => ({ ...window.__world.visitor }));
const shot = (name) => t.page.screenshot({ path: `${folder}${name}${mobile ? "-movil" : ""}.jpg`, type: "jpeg", quality: 86 });
const next = async () => {
 if (!mobile) return t.page.keyboard.press("KeyE");
 const at = await t.center(".touch__action");
 if (at) await t.page.touchscreen.tap(...at);
};

await t.page.waitForFunction(() => window.__world.visitor.phase === "coming", { timeout: 20000 });
await wait(1500);
await shot("alien-llegando");
await t.page.waitForFunction(() => ["greeting", "talking"].includes(window.__world.visitor.phase), { timeout: 20000 });
await wait(500);
await shot("alien-saluda");
await t.page.waitForFunction(() => window.__world.visitor.phase === "talking", { timeout: 6000 });
const lines = [];
for (let i = 0; i < 4; i++) {
 await wait(i === 0 ? 1200 : 700);
 lines.push(await t.speech());
 if (i === 0 || i === 2) await shot(`alien-habla-${i + 1}`);
 await next();
}
check(lines.every(Boolean) && new Set(lines).size === 4, `cuatro frases de bienvenida: ${lines.join(" | ")}`);
await t.page.waitForFunction(() => window.__world.visitor.phase === "home", { timeout: 20000 });
check(await t.evaluate(() => localStorage.getItem("alien-bienvenida") === "1"), "la bienvenida queda vista");
await t.put(0, -3.4, { settle: 800 });
await t.page.waitForFunction(() => window.__world.ui3d.hint?.text === "Hablar con el alien", { timeout: 6000 });
await next();
await wait(800);
check((await visitor()).phase === "talking" && (await t.speech())?.includes("Bienvenido"), "E repite la explicación");
console.log(t.pageErrors.join("\n") || "sin errores de página", t.logs.slice(0, 5).join("\n"));
await t.browser.close();
process.exit(0);
