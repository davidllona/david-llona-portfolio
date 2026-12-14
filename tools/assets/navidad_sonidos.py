import glob
import json
import os
import sys

import aud
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "navidad")
DATA = os.path.join(ROOT, "src", "worlds", "living", "christmas", "soundData.json")
RATE = 44100
LEAD = 0.25


def find(pattern):
    found = sorted(path for path in glob.glob(os.path.join(SOURCE, pattern), recursive=True) if "__MACOSX" not in path)
    if not found:
        raise SystemExit(f"Falta el original: {pattern}")
    return found[0]


def read(path):
    sound = aud.Sound.file(path)
    if int(sound.specs[0]) != RATE:
        sound = sound.resample(RATE, True)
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


manifest = {}
total = 0


def emit(name, data, bitrate, file=None, **info):
    global total
    file = file or f"audio/navidad/{name}.mp3"
    path = os.path.join(ROOT, "public", file)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.ascontiguousarray(np.clip(data, -1, 1), dtype=np.float32)
    channels = aud.CHANNELS_STEREO if data.shape[1] == 2 else aud.CHANNELS_MONO
    aud.Sound.buffer(data, RATE).write(path, aud.RATE_44100, channels, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, bitrate * 1000, 16384)
    size = os.path.getsize(path)
    total += size
    manifest[name] = {"file": file, "bytes": size, "duration": round(len(data) / RATE, 3), **info}
    print(f"{name:16s} {size / 1000:7.1f} kB  {len(data) / RATE:6.2f} s")


if "mirar" in sys.argv:
    for pattern in ["**/Distant Sleigh Bells.wav", "**/Snow Footsteps Loop.wav", "**/Crunchy Snow Slide 1.wav", "**/Cold Wind Winter Ambience Loop.wav"]:
        data = read(find(pattern))
        marks = onsets(mono(data), gap=0.2, share=0.25)
        print(f"{pattern}: {len(data) / RATE:.1f} s, {len(marks)} golpes en {[round(m / RATE, 2) for m in marks[:14]]}, pico {float(np.abs(data).max()):.2f}")
    raise SystemExit

data = mono(read(find("**/Cold Wind Winter Ambience Loop.wav")))
span = 18.0
emit("viento", to_rms(seamless(data[int(10 * RATE) :], span, 2.5), 0.07), 56, loop=[LEAD, LEAD + span])

data = read(find("**/Distant Sleigh Bells.wav"))
loud = np.nonzero(np.abs(mono(data)[:, 0]) > np.abs(data).max() * 0.05)[0]
emit("campanas", fade(to_peak(data[max(0, loud[0] - int(0.05 * RATE)) :][: int(7 * RATE)], 0.8), 0.6, 2.4), 80)

data = mono(read(find("**/Crunchy Snow Slide 1.wav")))
emit("deslizamiento", fade(to_peak(data, 0.8), 0.01, 0.12), 64)

def crunches(track, floor=0.1, rest=0.25):
    win = int(0.02 * RATE)
    frames = np.sqrt(np.convolve(track[:, 0] ** 2, np.ones(win) / win, mode="same"))[::win]
    loud = frames > frames.max() * floor
    found, start, quiet = [], None, 0
    for i, on in enumerate(loud):
        if on:
            start = i if start is None else start
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet * 0.02 >= rest:
                found.append((start, i - quiet))
                start = None
    return [(a * win, (b + 1) * win, (a + int(np.argmax(frames[a : b + 1]))) * win) for a, b in found]


# Cada pisada de la grabación crece despacio y llega a lo más fuerte 0,2 s después de apoyar el pie: en el juego sonaba tarde y emborronada.
# Se corta cada una desde justo antes de su golpe más fuerte y se deja corta, para que caiga con el pie y no se pise con la siguiente al correr
SLOT, LENGTH, BEFORE = 0.3, 0.2, 0.03


def single(step, after=0.06, share=0.3):
    level = np.abs(step[:, 0])
    return level[int(after * RATE) :].max() < level.max() * share


data = mono(read(find("**/Snow Footsteps Loop.wav")))
steps = []
for _, _, loudest in crunches(data):
    step = data[max(0, loudest - int(BEFORE * RATE)) : loudest + int((LENGTH - BEFORE) * RATE)].copy()
    step *= np.linspace(1, 0, len(step), dtype=np.float32)[:, None] ** 1.6
    # Dos de las pisadas de la grabación son dobles (el pie resbala): se quedan fuera
    if single(step):
        steps.append(fade(to_peak(step, 0.85), 0.006, 0.02))
sheet = np.zeros((int(SLOT * RATE) * len(steps), 1), dtype=np.float32)
for index, step in enumerate(steps):
    a = index * int(SLOT * RATE) + int(0.005 * RATE)
    sheet[a : a + len(step)] = step
emit("pasos-nieve", sheet, 64, slots=len(steps), slot=SLOT, lead=0.005, length=LENGTH)

# La pista acaba en un final que se apaga: se funde con la entrada, también tranquila, y el bucle no se nota
data = read(find("christmas-audiocopper/Full Track.wav"))
period = len(data) / RATE - 3.05
emit("musica", to_rms(seamless(data, period, 3.0), 0.09), 96, file="musica/navidad.mp3", loop=[LEAD, round(LEAD + period, 4)])

os.makedirs(os.path.dirname(DATA), exist_ok=True)
with open(DATA, "w") as file:
    json.dump(manifest, file, indent=1)
    file.write("\n")
print(f"Total: {total / 1000:.0f} kB en {len(manifest)} archivos")
