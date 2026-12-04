import { open, check, wait } from "./common.mjs";
import { PITCH } from "../../src/worlds/living/layout.js";

// Tiros a media altura al lado que la barrera deja libre: con un portero normal, una buena parte tiene que entrar
const KICKS = 20;
const t = await open({ patience: 600000 });
const { page } = t;
await t.enter();
const middle = (PITCH.z0 + PITCH.z1) / 2;
await t.put(PITCH.x0 + 11.8, middle + 1.2, { settle: 1300 });
await page.keyboard.press("KeyE");
await wait(2300);
await t.evaluate(() => window.__world.football.startMode("faltas"));
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const results = {};
for (let i = 0; i < KICKS; i++) {
 await page.waitForFunction(() => ["aim", "over"].includes(window.__world.football.match.phase), { timeout: 15000 });
 if (await t.evaluate(() => window.__world.football.match.phase === "over")) await t.evaluate(() => window.__world.football.startMode("faltas"));
 await page.waitForFunction(() => window.__world.football.match.phase === "aim", { timeout: 15000 });
 const aside = await t.evaluate(() => window.__world.football.match.spot.z - window.__world.football.GOAL.z);
 const free = aside < 0 ? 1 : -1;
 const shot = { z: middle + free * (1.2 + random() * 0.9), y: 0.5 + random() * 1.4, power: 0.55 + random() * 0.2, curl: (random() - 0.5) * 1.2 };
 await t.evaluate((shot) => window.__world.football.release(shot), shot);
 await page.waitForFunction(() => window.__world.football.match.shot?.result, { timeout: 15000 });
 const result = await t.evaluate(() => window.__world.football.match.shot.result);
 results[result] = (results[result] ?? 0) + 1;
}
const goals = results.gol ?? 0;
check(goals / KICKS >= 0.4, `de ${KICKS} faltas al lado libre entran ${goals} (${Object.entries(results).map(([name, count]) => `${name} ${count}`).join(", ")})`);
check((results.barrera ?? 0) <= KICKS * 0.3, `la barrera para ${results.barrera ?? 0}: tapa su lado, no la portería entera`);
await t.done();
