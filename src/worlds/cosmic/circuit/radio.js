import added from "virtual:radio";
import { clipBuffer, loadExtra, play, playSample, playTrack } from "../../../audio/engine";
import { RADIO } from "../../../content/radio";
import { emit } from "../../../experience/state";
import soundData from "../soundData.json";

// Por debajo del motor: se oye de fondo, no tapa el coche
const VOLUME = 0.12;
// Entre canción y canción, una cuña del locutor alien: unas frases sueltas de su grabación, cada una con otro tono
const SPOT = { least: 3, most: 5, low: 0.8, high: 1.35, gain: 0.55, gap: 0.06, jingle: 0.5, tail: 0.4 };
const PHRASES = soundData["alien-voz"].phrases;
const titleOf = (file) => file.split("/").pop().replace(/\.mp3$/i, "").replace(/[-_]+/g, " ");

export const STATIONS = RADIO.stations.map((one) => ({ ...one, tracks: [...one.tracks, ...(added[one.id] ?? []).map((file) => ({ file, title: titleOf(file) }))] }));

const state = { tuned: 0, songs: STATIONS.map(() => 0), playing: null, token: 0, timers: [], now: null };
if (import.meta.env.DEV) window.__radio = state;

const later = (ms, work) => state.timers.push(window.setTimeout(work, ms));
function silence() {
 state.token += 1;
 state.playing?.stop(0.35);
 state.playing = null;
 state.timers.forEach((one) => window.clearTimeout(one));
 state.timers = [];
}
const tell = (now) => {
 state.now = now;
 emit("radio", now);
};

// Al cambiar de emisora se entra con la canción ya empezada, como en una radio de verdad
async function playSong(index, live) {
 const token = state.token, station = STATIONS[index], song = station.tracks[state.songs[index] % station.tracks.length], name = `radio:${song.file}`;
 tell({ station: station.name, title: song.title, dj: false });
 await loadExtra({ [name]: { file: song.file } });
 if (token !== state.token) return;
 const length = clipBuffer(name)?.duration ?? 0;
 state.playing = playTrack(name, { volume: VOLUME, offset: live ? Math.random() * length * 0.5 : 0 });
 const ended = state.playing?.ended;
 if (!ended) return;
 await ended;
 if (token !== state.token) return;
 state.songs[index] += 1;
 spot(index);
}

function spot(index) {
 const token = state.token;
 tell({ station: STATIONS[index].name, title: RADIO.dj, dj: true });
 play("radio-jingle");
 let start = SPOT.jingle;
 const count = SPOT.least + Math.floor(Math.random() * (SPOT.most - SPOT.least + 1));
 for (let i = 0; i < count; i++) {
  const [from, to] = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  const rate = SPOT.low + Math.random() * (SPOT.high - SPOT.low);
  later(start * 1000, () => token === state.token && playSample("alien-voz", { gain: SPOT.gain, rate, offset: from, duration: to - from }));
  start += (to - from) / rate + SPOT.gap;
 }
 later((start + SPOT.tail) * 1000, () => token === state.token && playSong(index, false));
}

function tune(index) {
 silence();
 state.tuned = index;
 if (index === null) {
  tell(null);
  emit("musica", { level: 1 });
  return;
 }
 emit("musica", { level: 0 });
 playSong(index, true);
}

export const radio = {
 // Al subir al coche suena la última emisora que se dejó puesta
 on: () => tune(state.tuned),
 off() {
  silence();
  tell(null);
  emit("musica", { level: 1 });
 },
 // Q o el botón táctil: la siguiente emisora, y después de la última, apagada
 next() {
  play("radio-dial");
  const index = state.tuned === null ? 0 : state.tuned + 1;
  tune(index < STATIONS.length ? index : null);
 },
 now: () => state.now,
};
