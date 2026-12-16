import { useEffect } from "react";
import { isReady, loadExtra, playSample, setExtraVolume, startExtraLoop, stopExtraLoop } from "../../audio/engine";
import { events, player } from "../../experience/state";
import { lab } from "../../game/labQuest";
import { cinema } from "./cinema";
import { BOOTH, CORE, DOME, MACHINES, SCREEN, TV, inField } from "./layout";
import soundData from "./soundData.json";

const asked = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get("musica")) : 0;
const TRACK = [1, 2].includes(asked) ? asked : 1;
const MUSIC = `musica-${TRACK}`;
const MUSIC_VOLUME = 0.14;
const AMBIENCE_VOLUME = 0.07;
const HUM_VOLUME = 0.1;
const BEAM_AT = 900;
// El proyector se oye alrededor del autocine y se apaga con la distancia; los recreativos, solo dentro de la cúpula
const PROJECTOR = { volume: 0.2, reach: 16 };
const ARCADE = { volume: 0.2, edge: 1.2 };
// La tele y el trigo suenan solo mientras hacen falta, y se apagan con la distancia
const TV_HUM = { volume: 0.12, reach: 9 };
const WHEAT = { volume: 0.22, walk: 0.4, full: 2.5 };
// El piano de los cortos: dentro del coche se oye y la música de fondo se aparta; desde fuera, apenas
const PIANO = { seated: 0.34, outside: 0.04, reach: 26, music: 0.25 };
const LOOPS = [MUSIC, "ambiente", "zumbido", "proyector", "recreativos"];
const NEAR_LOOPS = ["tele-zumbido", "trigo", "piano"];
const fade = (distance, reach) => Math.max(0, 1 - distance / reach) ** 2;
// El alien habla a trozos sueltos de su grabación, cada uno con otro tono
const VOICE = { gain: 0.55, gap: 0.05, low: 0.9, high: 1.25 };
const PHRASES = soundData["alien-voz"].phrases;

export function CosmicSounds() {
 useEffect(() => {
  let live = true, started = false, humming = false, loaded = false, watching = false;
  const pending = [], playing = {}, tv = { on: false };
  const follow = (name, volume) => {
   if (volume > 0.002) {
    if (!playing[name]) playing[name] = startExtraLoop(name, volume, 0.6);
    else setExtraVolume(name, volume, 0.3);
   } else if (playing[name]) {
    stopExtraLoop(name, 0.8);
    playing[name] = false;
   }
  };
  const later = (ms, work) => pending.push(window.setTimeout(work, ms));
  const files = Object.fromEntries([...LOOPS, ...NEAR_LOOPS, "tele-encender", "encendido", "rayo", "salto", "antena", "ganar", "perder", "aplausos", "alien-voz"].map((name) => [name, soundData[name]]));
  const begin = () => {
   started = true;
   loadExtra(files).then(() => {
    if (!live) return;
    startExtraLoop(MUSIC, MUSIC_VOLUME, 4.5);
    startExtraLoop("ambiente", AMBIENCE_VOLUME, 3);
    startExtraLoop("proyector", 0, 1);
    startExtraLoop("recreativos", 0, 1);
    loaded = true;
   });
  };
  const onVoyage = (event) => {
   if (event.detail?.phase !== "leaving") return;
   for (const name of [...LOOPS, ...NEAR_LOOPS]) stopExtraLoop(name, 2);
   Object.keys(playing).forEach((name) => (playing[name] = false));
   humming = false;
   loaded = false;
  };
  const onBones = (event) => event.detail?.type === "end" && playSample(event.detail.record ? "ganar" : "perder", { gain: 0.5 });
  const onApplause = () => playSample("aplausos", { gain: 0.45 });
  // Algunos guiños bajan la música un rato
  const onMusic = (event) => loaded && setExtraVolume(MUSIC, MUSIC_VOLUME * event.detail.level, 1.5);
  const onLab = (event) => {
   const { type, id } = event.detail ?? {};
   if (type === "starting") {
    const { x, z } = MACHINES[id];
    playSample("encendido", { x, z, gain: 0.6 });
    later(BEAM_AT, () => live && playSample("rayo", { x: (x + CORE.x) / 2, z: (z + CORE.z) / 2, gain: 0.5 }));
   } else if (type === "antenna") playSample("antena", { gain: 0.2 });
   else if (type === "finale") playSample("encendido", { x: CORE.x, z: CORE.z, gain: 0.7, rate: 0.72 });
   else if (type === "lit") playSample("antena", { gain: 0.28 });
  };
  const onTv = (event) => {
   tv.on = event.detail.on;
   if (tv.on) playSample("tele-encender", { x: TV.x, z: TV.z, gain: 0.5 });
  };
  let chatter = [];
  const onAlien = ({ detail: { x, z, count } }) => {
   chatter.forEach((one) => window.clearTimeout(one));
   chatter = [];
   let start = 0;
   for (let i = 0; i < count; i++) {
    const [from, to] = PHRASES[Math.floor(Math.random() * PHRASES.length)];
    const rate = VOICE.low + Math.random() * (VOICE.high - VOICE.low);
    chatter.push(window.setTimeout(() => live && playSample("alien-voz", { x, z, gain: VOICE.gain, rate, offset: from, duration: to - from }), start * 1000));
    start += (to - from) / rate + VOICE.gap;
   }
  };
  const onSound = (event) => event.detail?.id === "jump" && !player.hidden && playSample("salto", { gain: 0.1, rate: 0.96 + Math.random() * 0.08 });
  events.addEventListener("voyage", onVoyage);
  events.addEventListener("lab", onLab);
  events.addEventListener("sound", onSound);
  events.addEventListener("huesos", onBones);
  events.addEventListener("aplausos", onApplause);
  events.addEventListener("musica", onMusic);
  events.addEventListener("tele", onTv);
  events.addEventListener("alien-habla", onAlien);
  const timer = window.setInterval(() => {
   if (!isReady()) return;
   if (!started) begin();
   const on = lab.count() > 0 && !player.hidden;
   if (on && !humming) humming = startExtraLoop("zumbido", HUM_VOLUME, 2);
   else if (!on && humming) {
    stopExtraLoop("zumbido", 1.5);
    humming = false;
   }
   if (!loaded) return;
   const { x, z } = player.position, away = player.hidden ? 1 : 0;
   setExtraVolume("proyector", PROJECTOR.volume * fade(Math.hypot(x - BOOTH.x, z - BOOTH.z), PROJECTOR.reach) * (1 - away), 0.4);
   setExtraVolume("recreativos", Math.hypot(x - DOME.x, z - DOME.z) < DOME.r - ARCADE.edge && !away ? ARCADE.volume : 0, 0.6);
   follow("tele-zumbido", tv.on ? TV_HUM.volume * fade(Math.hypot(x - TV.x, z - TV.z), TV_HUM.reach) : 0);
   const seated = cinema.car !== null;
   follow("piano", seated ? PIANO.seated : PIANO.outside * fade(Math.hypot(x - SCREEN.x, z - SCREEN.z), PIANO.reach) * (1 - away));
   if (seated !== watching) {
    watching = seated;
    setExtraVolume(MUSIC, MUSIC_VOLUME * (seated ? PIANO.music : 1), 1.5);
   }
   const speed = Math.hypot(player.velocity.x, player.velocity.z);
   follow("trigo", inField(x, z) && !away && speed > WHEAT.walk ? WHEAT.volume * Math.min(1, speed / WHEAT.full) : 0);
  }, 300);
  if (import.meta.env.DEV) window.__world.cosmicSounds = { track: TRACK };
  return () => {
   live = false;
   window.clearInterval(timer);
   pending.forEach((one) => window.clearTimeout(one));
   events.removeEventListener("voyage", onVoyage);
   events.removeEventListener("lab", onLab);
   events.removeEventListener("sound", onSound);
   events.removeEventListener("huesos", onBones);
   events.removeEventListener("aplausos", onApplause);
   events.removeEventListener("musica", onMusic);
   events.removeEventListener("tele", onTv);
   events.removeEventListener("alien-habla", onAlien);
   chatter.forEach((one) => window.clearTimeout(one));
   for (const name of [...LOOPS, ...NEAR_LOOPS]) stopExtraLoop(name, 1);
  };
 }, []);
 return null;
}
