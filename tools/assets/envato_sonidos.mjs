// Los sonidos de Envato del bloque S: node tools/assets/envato_sonidos.mjs (pide ffmpeg en el PATH)
// Los originales no van al repositorio: se descargan con la cuenta de David en originales/envato/
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SOURCE = join(ROOT, "originales", "envato");
const RATE = 44100;
// El margen que piden los bucles: el MP3 mete silencio en las puntas y el motor empalma por dentro
const PAD = 0.25;

const find = (folder, pattern) => {
 const walk = (at) => readdirSync(at, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? walk(join(at, one.name)) : [join(at, one.name)]));
 const found = existsSync(join(SOURCE, folder)) ? walk(join(SOURCE, folder)).find((file) => pattern.test(file)) : null;
 if (!found) throw new Error(`Falta el original de ${folder} en originales/envato/`);
 return found;
};

const ffmpeg = (args, input) => {
 const run = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-y", ...args], { input, maxBuffer: 1 << 30 });
 if (run.status !== 0) throw new Error(run.stderr.toString().slice(-600));
 return run;
};

function decode(file, channels, filters = []) {
 const { stdout } = ffmpeg(["-i", file, ...(filters.length ? ["-af", filters.join(",")] : []), "-ac", String(channels), "-ar", String(RATE), "-f", "f32le", "-"]);
 return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.byteLength / 4).slice();
}

const at = (seconds, channels = 1) => Math.round(seconds * RATE) * channels;

function trim(data, channels = 1, floor = 0.004) {
 let start = 0, end = data.length - 1;
 while (start < end && Math.abs(data[start]) < floor) start++;
 while (end > start && Math.abs(data[end]) < floor) end--;
 return data.slice(Math.max(0, start - (start % channels) - at(0.01, channels)), Math.min(data.length, end - (end % channels) + at(0.05, channels)));
}

function fade(data, channels, into, out) {
 const a = at(into, channels), b = at(out, channels);
 for (let i = 0; i < a; i++) data[i] *= i / a;
 for (let i = 0; i < b; i++) data[data.length - 1 - i] *= i / b;
 return data;
}

// La cola del tramo se funde con su principio, a potencia constante, y el bucle vuelve sin clic
function loop(data, from, length, cross) {
 const start = at(from), size = at(length), mix = at(cross), pad = at(PAD);
 const turn = new Float32Array(size);
 for (let i = 0; i < size; i++) {
  const k = i / mix;
  turn[i] = i < mix ? data[start + i] * Math.sin((k * Math.PI) / 2) + data[start + size + i] * Math.cos((k * Math.PI) / 2) : data[start + i];
 }
 const out = new Float32Array(size + pad * 2);
 out.set(turn.subarray(size - pad), 0);
 out.set(turn, pad);
 out.set(turn.subarray(0, pad), pad + size);
 return out;
}

function loudness(data, channels) {
 const { stderr } = ffmpeg(["-f", "f32le", "-ar", String(RATE), "-ac", String(channels), "-i", "-", "-af", "ebur128", "-f", "null", "-"], Buffer.from(data.buffer));
 const found = /Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(stderr.toString());
 return found ? Number(found[1]) : -70;
}

function write(name, data, { channels = 1, lufs, peak = 0.8, bitrate = "64k", filters = [] }) {
 const top = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
 const heard = loudness(data, channels);
 // A los golpes muy cortos el medidor no les saca sonoridad: van por el pico
 const gain = Math.min(heard > -60 ? 10 ** ((lufs - heard) / 20) : Infinity, peak / top);
 const out = join(ROOT, "public", name);
 mkdirSync(dirname(out), { recursive: true });
 ffmpeg(["-f", "f32le", "-ar", String(RATE), "-ac", String(channels), "-i", "-", "-af", [`volume=${gain.toFixed(4)}`, ...filters].join(","), "-c:a", "libmp3lame", "-b:a", bitrate, "-map_metadata", "-1", out], Buffer.from(data.buffer));
 const seconds = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString().trim();
 console.log(`${name}: ${Number(seconds).toFixed(2)} s, ${(statSync(out).size / 1000).toFixed(0)} kB, ${(heard + 20 * Math.log10(gain)).toFixed(1)} LUFS`);
}

const waltz = decode(find("halloween-waltz", /main-full\.wav$/), 2);
write("musica/halloween.mp3", fade(trim(waltz, 2), 2, 0.01, 0.4), { channels: 2, lufs: -19, bitrate: "96k" });

// La grabación trae cuatro pistas; las dos de delante, sin el retumbar del viento
const cicadas = decode(find("field-cicadas", /\.wav$/), 1, ["pan=mono|c0=0.5*c0+0.5*c1", "highpass=f=300"]);
write("sounds/living/cigarras.mp3", loop(cicadas, 40, 16, 2), { lufs: -20 });

const leaves = decode(find("footsteps-walking-over-dry-leaves", /\.wav$/), 1, ["highpass=f=120"]);
write("sounds/living/hojas-secas.mp3", loop(leaves, 0.12, 1.55, 0.12), { lufs: -20, peak: 0.92 });

// Lejos: sin los agudos más finos y con el eco de la plaza
const bats = decode(find("bats-flying-flapping-wings-squeak", /_01\.wav$/), 1, ["highpass=f=250", "lowpass=f=5200", "aecho=0.8:0.6:90|170:0.25|0.15"]);
write("sounds/twisted/murcielagos.mp3", fade(trim(bats).slice(0, at(4.2)), 1, 0.25, 1.6), { lufs: -19 });

const door = decode(find("old-wooden-door-creaking", /\.wav$/), 1, ["apad=pad_dur=1.2", "aecho=0.8:0.7:60|130:0.3|0.18"]);
write("sounds/twisted/puerta-cruje.mp3", fade(trim(door, 1, 0.0004), 1, 0.005, 0.25), { lufs: -18 });

const ghost = decode(find("spooky-cartoon-ghost", /\.wav$/), 1);
write("sounds/twisted/fantasma.mp3", fade(trim(ghost).slice(0, at(4.6)), 1, 0.01, 1.2), { lufs: -16.5 });
