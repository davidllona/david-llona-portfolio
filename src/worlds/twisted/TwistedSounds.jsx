import { useEffect } from "react";
import { isReady, loadExtra, playSample, setExtraVolume, setStepSound, startExtraLoop, stopExtraLoop } from "../../audio/engine";
import { events, player, voyage } from "../../experience/state";
import { clock } from "../../game/clock";
import { SPIN_AT } from "./clockwork";
import { BELL, FIREFLIES, MUSHROOMS, height } from "./layout";
import { STRIKE_GAP, TOLLS, midnight } from "./midnightClock";
import { isHalloween, station } from "../../game/season";
import { quest } from "../../game/moonQuest";
import soundData from "./soundData.json";

const asked = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get("musica")) : 0;
const TRACK = [1, 2, 3].includes(asked) ? asked : 1;
const MUSIC = `musica-${TRACK}`;
const MUSIC_VOLUME = 0.3;
// En verano cantan algo más
const CRICKETS_VOLUME = station.id === "verano" ? 0.42 : 0.32;
const RECORD = { name: "disco", file: soundData["musica-3"].file, volume: 0.34, under: 0.03 };

export function TwistedSounds() {
 useEffect(() => {
  let live = true, started = false, timer = 0;
  const pending = [];
  const later = (ms, work) => pending.push(window.setTimeout(work, ms));
  const files = Object.fromEntries([MUSIC, "grillos-noche", "campanada", "destello-1", "destello-2", "destello-3", "destello-4", "pasos-madera", "buho"].map((name) => [name, soundData[name]]));
  const sparkle = (gain = 0.45) => playSample(`destello-${1 + Math.floor(Math.random() * 4)}`, { gain, rate: 0.94 + Math.random() * 0.12 });
  const strike = (count, gain) => {
   for (let i = 0; i < count; i++) later(i * STRIKE_GAP * 1000, () => live && playSample("campanada", { gain, rate: 1 - i * 0.004 }));
  };
  const begin = () => {
   started = true;
   loadExtra(files).then(() => {
    if (!live) return;
    startExtraLoop(MUSIC, MUSIC_VOLUME, 4.5);
    startExtraLoop("grillos-noche", CRICKETS_VOLUME, 3);
    setStepSound("step-wood", "pasos-madera");
   });
  };
  const onVoyage = (event) => {
   if (event.detail?.phase !== "leaving") return;
   stopExtraLoop(MUSIC, 2);
   stopExtraLoop("grillos-noche", 2);
   stopExtraLoop(RECORD.name, 2);
  };
  const onRecord = (event) => {
   const on = event.detail?.playing;
   setExtraVolume(MUSIC, on ? RECORD.under : MUSIC_VOLUME, 1.2);
   if (!on) {
    stopExtraLoop(RECORD.name, 1.5);
    return;
   }
   loadExtra({ [RECORD.name]: { file: RECORD.file } }).then(() => live && startExtraLoop(RECORD.name, RECORD.volume, 1.2));
  };
  const onMidnight = () => strike(TOLLS, 0.55);
  const onGrapes = (event) => {
   const phase = event.detail?.phase;
   if (phase === "start" || phase === "end") setExtraVolume(MUSIC, phase === "start" ? RECORD.under : MUSIC_VOLUME, phase === "start" ? 1.5 : 4);
  };
  const onInteract = () => sparkle(0.5);
  const onQuest = (event) => {
   if (event.detail?.type === "gear") sparkle(0.6);
   else if (event.detail?.type === "start") later(SPIN_AT * 1000, () => live && strike(4, 0.6));
  };
  events.addEventListener("voyage", onVoyage);
  events.addEventListener("record", onRecord);
  events.addEventListener("midnight", onMidnight);
  events.addEventListener("uvas", onGrapes);
  events.addEventListener("interact", onInteract);
  events.addEventListener("quest", onQuest);

  let lastHour = null, nearBell = false, bellAt = -1e9, owlAt = performance.now() + 18000 + Math.random() * 20000, touched = -1, touchedAt = 0;
  timer = window.setInterval(() => {
   if (!isReady()) return;
   if (!started) begin();
   if (voyage.phase !== "idle" || player.hidden) return;
   const now = performance.now(), { x, z } = player.position;
   const hour = Math.floor(clock().hour);
   if (lastHour !== null && hour !== lastHour && midnight.toll === 0) {
    // La medianoche de Halloween suena aunque nadie haya arreglado el reloj
    if (hour === 0 && isHalloween) strike(TOLLS, 0.5);
    else if (quest.running()) strike(hour % 12 || 12, 0.4);
   }
   lastHour = hour;
   const close = Math.hypot(x - BELL.x, z - BELL.z) < 8;
   if (close && !nearBell && now - bellAt > 60000 && quest.running()) {
    bellAt = now;
    strike(2, 0.6);
   }
   nearBell = close;
   if (now > owlAt) {
    owlAt = now + 25000 + Math.random() * 35000;
    playSample("buho", { gain: 0.16, pan: Math.random() < 0.5 ? -0.65 : 0.65, rate: 0.95 + Math.random() * 0.08 });
   }
   if (now - touchedAt > 1400) {
    let hit = -1;
    for (let i = 0; i < MUSHROOMS.length && hit < 0; i++) if (Math.abs(MUSHROOMS[i].x - x) < 0.6 && Math.abs(MUSHROOMS[i].z - z) < 0.6) hit = i;
    for (let i = 0; i < FIREFLIES.length && hit < 0; i++) if (Math.hypot(FIREFLIES[i].x - x, FIREFLIES[i].z - z) < 0.9 && Math.abs(height(x, z) + FIREFLIES[i].lift - player.position.y) < 2.5) hit = 1000 + i;
    if (hit >= 0 && hit !== touched) {
     touched = hit;
     touchedAt = now;
     sparkle(0.32);
    }
   }
  }, 250);
  if (import.meta.env.DEV) window.__world.twistedSounds = { track: TRACK, strike: (count) => strike(count, 0.4) };
  return () => {
   live = false;
   window.clearInterval(timer);
   pending.forEach((one) => window.clearTimeout(one));
   events.removeEventListener("record", onRecord);
   events.removeEventListener("midnight", onMidnight);
   events.removeEventListener("uvas", onGrapes);
   events.removeEventListener("voyage", onVoyage);
   events.removeEventListener("interact", onInteract);
   events.removeEventListener("quest", onQuest);
   stopExtraLoop(MUSIC, 1);
   stopExtraLoop("grillos-noche", 1);
   setStepSound("step-wood", null);
  };
 }, []);
 return null;
}
