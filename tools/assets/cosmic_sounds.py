import glob
import json
import os
import sys

import aud
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "mundo3")
SOUNDS = os.path.join(ROOT, "assets-externos", "sonidos")
TRACKS = os.path.join(ROOT, "assets-externos", "musica")
OUT = os.path.join(ROOT, "public", "sounds", "cosmic")
DATA = os.path.join(ROOT, "src", "worlds", "cosmic", "soundData.json")
RATE = 44100
LEAD = 0.25
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def find(pattern, root=SOURCE):
    found = sorted(glob.glob(os.path.join(root, pattern), recursive=True))
    if not found:
        raise SystemExit(f"Falta el original: {pattern}")
    return found[0]


def read(path):
    sound = aud.Sound.file(path)
    if int(sound.specs[0]) != RATE:
        sound = sound.resample(RATE, aud.RESAMPLE_QUALITY_HIGH) if hasattr(aud, "RESAMPLE_QUALITY_HIGH") else sound.resample(RATE, True)
    data = np.array(sound.data(), dtype=np.float32)
    return data if data.ndim == 2 else data[:, None]


def mono(data):
    return data.mean(axis=1, keepdims=True)


def fade(data, fade_in=0.004, fade_out=0.03):
    data = data.copy()
    n = min(len(data), int(fade_in * RATE))
    if n:
        data[:n] *= np.linspace(0, 1, n, dtype=np.float32)[:, None]
    n = min(len(data), int(fade_out * RATE))
    if n:
        data[-n:] *= np.linspace(1, 0, n, dtype=np.float32)[:, None] ** 2
    return data


def limit(data, ceiling=0.94):
    knee = 0.7
    over = np.abs(data) > knee
    out = data.copy()
    out[over] = np.sign(data[over]) * (knee + (ceiling - knee) * np.tanh((np.abs(data[over]) - knee) / (ceiling - knee)))
    return out


def to_peak(data, peak=0.9):
    return data * (peak / max(1e-6, float(np.abs(data).max())))


def to_rms(data, rms):
    now = float(np.sqrt((data.astype(np.float64) ** 2).mean()))
    return limit(data * (rms / max(1e-6, now)))


def seamless(data, period, blend):
    p, b = int(period * RATE), int(blend * RATE)
    body = data[:p].copy()
    tail = data[p : p + b]
    t = np.linspace(0, np.pi / 2, b, dtype=np.float32)[:, None]
    body[:b] = body[:b] * np.sin(t) + tail * np.cos(t)
    lead = int(LEAD * RATE)
    return np.concatenate([body[-lead:], body, body[: lead * 2]])


def onsets(track, gap=0.25, share=0.3):
    win = int(0.01 * RATE)
    envelope = np.sqrt(np.convolve(track[:, 0] ** 2, np.ones(win) / win, mode="same"))
    threshold = envelope.max() * share
    found, i = [], 0
    while i < len(envelope):
        if envelope[i] > threshold:
            found.append(i)
            i += int(gap * RATE)
        else:
            i += 1
    return found


if "mirar" in args:
    for pattern in ["pixels-of-solar-energy/*main-full.wav", "pixels-of-solar-energy/loops/*.wav", "chill-ambient-space/*.wav", "space-ambient/*.wav", "cartoon-sci-fi-power-up/*.wav", "futuristic-sci-fi-energy-beams/*.wav", "futuristic-sci-fi-machine-hum/*.wav", "sci-fi-lava-planet-background-ambience-loop-1/*.wav", "cartoon-jump-boing/**/*.wav", "telemetry-radio-transmission-type-beeps/*.wav"]:
        for path in sorted(glob.glob(os.path.join(SOURCE, pattern), recursive=True)):
            data = read(path)
            marks = onsets(mono(data))
            print(f"{os.path.basename(path)}: {len(data) / RATE:.1f} s, {data.shape[1]} canales, {len(marks)} golpes, pico {float(np.abs(data).max()):.2f}")
    raise SystemExit

manifest = {}
total = 0


def write(path, data, bitrate):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.ascontiguousarray(np.clip(data, -1, 1), dtype=np.float32)
    channels = aud.CHANNELS_STEREO if data.shape[1] == 2 else aud.CHANNELS_MONO
    aud.Sound.buffer(data, RATE).write(path, aud.RATE_44100, channels, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, bitrate * 1000, 16384)
    return os.path.getsize(path)


def emit(name, data, bitrate, file=None, **info):
    global total
    file = file or f"sounds/cosmic/{name}.mp3"
    size = write(os.path.join(ROOT, "public", file), data, bitrate)
    total += size
    manifest[name] = {"file": file, "bytes": size, "duration": round(len(data) / RATE, 3), **info}
    print(f"{name:16s} {size / 1000:7.1f} kB  {len(data) / RATE:6.2f} s")


def music(name, title, pattern, rms=0.085, bitrate=96, blend=3.0, most=None, root=SOURCE):
    data = read(find(pattern, root))
    if data.shape[1] == 1:
        data = np.concatenate([data, data], axis=1)
    if most:
        data = data[: int(most * RATE)]
    period = len(data) / RATE - blend - 0.05
    data = seamless(data, period, blend)
    emit(name, to_rms(data, rms), bitrate, file=f"musica/{title}.mp3", loop=[LEAD, round(LEAD + period, 4)])


# Las tres primeras ya no suenan en el mundo 3, pero siguen en la gramola de la casa del árbol
music("energia-solar", "energia-solar", "pixels-of-solar-energy/*main-full.wav")
music("espacio-tranquilo", "espacio-tranquilo", "chill-ambient-space/*.wav")
music("ambiente-espacial", "ambiente-espacial", "space-ambient/*.wav")
# Recortadas a 140 s para quedarse en el peso de las demás pistas
music("musica-1", "conduccion-nocturna", "night-drive-synthwave/*main-full.wav", most=140, root=TRACKS)
music("musica-2", "noche-galactica", "galactic-night-drive/*.wav", most=140, root=TRACKS)


def trimmed(pattern, most, lead=0.006, floor=0.03):
    data = mono(read(find(pattern)))
    loud = np.nonzero(np.abs(data[:, 0]) > np.abs(data).max() * floor)[0]
    return data[max(0, loud[0] - int(lead * RATE)) :][: int(most * RATE)]


emit("encendido", fade(to_peak(trimmed("cartoon-sci-fi-power-up/*.wav", 2.4), 0.8), 0.004, 0.5), 80)
emit("rayo", fade(to_peak(trimmed("futuristic-sci-fi-energy-beams/*.wav", 2.6), 0.8), 0.004, 0.9), 80)
data = mono(read(find("futuristic-sci-fi-machine-hum/*.wav")))
span = min(9.0, len(data) / RATE - 2.6)
emit("zumbido", to_rms(seamless(data[int(0.5 * RATE) :], span, 2), 0.08), 64, loop=[LEAD, LEAD + round(span, 4)])
data = mono(read(find("sci-fi-lava-planet-background-ambience-loop-1/*.wav")))
span = min(20.0, len(data) / RATE - 2.6)
emit("ambiente", to_rms(seamless(data, span, 2), 0.07), 64, loop=[LEAD, LEAD + round(span, 4)])
emit("salto", fade(to_peak(trimmed("cartoon-jump-boing/**/*.wav", 0.9), 0.75), 0.003, 0.2), 64)
emit("antena", fade(to_peak(trimmed("telemetry-radio-transmission-type-beeps/*.wav", 3.2), 0.7), 0.004, 0.6), 64)
data = mono(read(find("film-projector-running/**/*Projector 2.wav", SOUNDS)))
emit("proyector", to_rms(seamless(data[int(2 * RATE) :], 10.0, 1.5), 0.09), 64, loop=[LEAD, LEAD + 10.0])
data = mono(read(find("arcade-ambience/**/*Ambience.wav", SOUNDS)))
emit("recreativos", to_rms(seamless(data[int(3 * RATE) :], 18.0, 2), 0.08), 64, loop=[LEAD, LEAD + 18.0])
emit("ganar", fade(to_peak(read(find("arcade-win/*.wav", SOUNDS)), 0.8), 0.004, 0.2), 96)
data = read(find("crowd-cheering-and-applauding/*.wav", SOUNDS))
emit("aplausos", fade(to_peak(data[int(1 * RATE) : int(8 * RATE)], 0.75), 0.3, 2.0), 80)
data = mono(read(find("old-tv-switch-on-and-off-with-hum-and-buzz/*.wav", SOUNDS)))
emit("tele-encender", fade(to_peak(data[: int(2.6 * RATE)], 0.7), 0.004, 0.4), 80)
emit("tele-zumbido", to_rms(seamless(data[int(6 * RATE) :], 8.0, 1.5), 0.05), 64, loop=[LEAD, LEAD + 8.0])
data = mono(read(find("rustling-leaves-mimic-walking-through-wheat/*.wav", SOUNDS)))
emit("trigo", to_rms(seamless(data[int(1 * RATE) :], 2.6, 0.5), 0.07), 64, loop=[LEAD, LEAD + 2.6])


# El coche del circuito: el motor y el chirrido son bucles que se tocan con el tono y el volumen del momento
data = mono(read(find("car-engine-loop/*.wav", SOUNDS)))
emit("motor", to_rms(seamless(data, 4.0, 0.8), 0.1), 64, loop=[LEAD, LEAD + 4.0])
data = mono(read(find("tires-screeching/**/*Sound (3).wav", SOUNDS)))
emit("chirrido", to_rms(seamless(data[int(0.3 * RATE) :], 1.4, 0.4), 0.09), 64, loop=[LEAD, LEAD + 1.4])
for number in (1, 2):
    data = mono(read(find(f"tires-screeching/**/*Sound ({number}).wav", SOUNDS)))
    emit(f"frenazo-{number}", fade(to_peak(data, 0.75), 0.004, 0.4), 64)
data = mono(read(find("car-crash-and-spin-with-tire-screech/*.wav", SOUNDS)))
emit("choque", fade(to_peak(data, 0.85), 0.002, 0.3), 80)


# La voz del alien en frases cortas: se cortan por los valles de volumen y cada una se toca suelta, con otro tono cada vez
def phrases(data, shortest=0.35, longest=1.3, quiet=0.18):
    win = int(0.02 * RATE)
    envelope = np.sqrt(np.convolve(data[:, 0] ** 2, np.ones(win) / win, mode="same"))[::win]
    loud = envelope > envelope.max() * 0.04
    out, start = [], None
    for i, on in enumerate(loud):
        t = i * 0.02
        if on and start is None:
            start = t
        elif start is not None and ((not on and t - start >= shortest) or t - start >= longest or (t - start >= shortest and envelope[i] < envelope.max() * quiet and envelope[i] <= envelope[max(0, i - 1)] and envelope[i] <= envelope[min(len(envelope) - 1, i + 1)])):
            out.append([round(start, 2), round(t, 2)])
            start = None
    return out


data = mono(read(find("cute-cartoon-alien-talking-gibberish-2/**/*Conversation.wav", SOUNDS)))
emit("alien-voz", fade(to_peak(data, 0.85), 0.004, 0.05), 80, phrases=phrases(data))
data = mono(read(find("silent-movie-piano/*[[]vintage[]].wav", TRACKS)))
emit("piano", fade(to_rms(data, 0.08), 0.01, 2.0), 64, file="musica/piano-cine-mudo.mp3")

# Ocho bits para las recreativas: el pack solo numera los clips, así que se eligen por su forma (barrido que sube o baja, ruido o tono, duración)
EIGHT_BIT = {
    "8bit-disparo": 7,
    "8bit-salto": 2,
    "8bit-golpe": 5,
    "8bit-patada": 4,
    "8bit-bloqueo": 8,
    "8bit-especial": 22,
    "8bit-explosion": 21,
    "8bit-come": 6,
    "8bit-mejora": 25,
    "8bit-captura": 3,
    "8bit-vida": 32,
    "8bit-moneda": 11,
    "8bit-asalto": 29,
    "8bit-fin": 27,
    "8bit-escudo": 9,
}
for name, number in EIGHT_BIT.items():
    data = mono(read(find(f"8-bit-retro-video-game-sound-effects-pack/*Sfx ({number}).wav", SOUNDS)))
    emit(name, fade(to_peak(data, 0.7), 0.002, 0.03), 64, file=f"sounds/arcade/{name[5:]}.mp3")

with open(DATA, "w") as file:
    json.dump(manifest, file, indent=1)
    file.write("\n")
print(f"Total: {total / 1000:.0f} kB en {len(manifest)} archivos")
