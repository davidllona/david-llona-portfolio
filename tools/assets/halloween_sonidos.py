import glob
import os

import aud
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = os.path.join(ROOT, "assets-externos", "sonidos", "rain-and-rolling-thunders-loop", "*.wav")
OUT = os.path.join(ROOT, "public", "audio", "halloween")
RATE = 44100
# Los dos truenos más limpios de la grabación, en segundos
ROLLS = [(26.6, 34.0), (52.4, 63.6)]


def far_away(data, knee=420, end=1100):
    # Sin agudos se va la lluvia de debajo y el trueno suena lejos
    spectrum = np.fft.rfft(data)
    at = np.fft.rfftfreq(len(data), 1 / RATE)
    keep = np.clip((end - at) / (end - knee), 0, 1)
    return np.fft.irfft(spectrum * keep**2 * (at > 25), len(data)).astype(np.float32)


def shape(data, start=1.2, tail=3.2):
    a, b = int(start * RATE), int(tail * RATE)
    data[:a] *= np.linspace(0, 1, a, dtype=np.float32) ** 1.5
    data[-b:] *= np.linspace(1, 0, b, dtype=np.float32) ** 1.5
    return data * (0.85 / np.abs(data).max())


found = glob.glob(SOURCE)
if not found:
    raise SystemExit(f"Falta el original: {SOURCE}")
whole = np.array(aud.Sound.file(found[0]).data(), dtype=np.float32).mean(axis=1)
os.makedirs(OUT, exist_ok=True)
for number, (start, end) in enumerate(ROLLS, 1):
    data = shape(far_away(whole[int(start * RATE) : int(end * RATE)]))
    path = os.path.join(OUT, f"trueno-{number}.mp3")
    aud.Sound.buffer(np.ascontiguousarray(data[:, None]), RATE).write(path, aud.RATE_44100, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 48000, 16384)
    print(f"trueno-{number}: {os.path.getsize(path) / 1000:.0f} kB, {len(data) / RATE:.1f} s")


# De aquí abajo, sonidos hechos desde cero: el portazo y la mecedora
chance = np.random.default_rng(1031)


def seconds(length):
    return np.arange(int(length * RATE)) / RATE


def band(sound, low, high, soft=0.4):
    spectrum = np.fft.rfft(sound)
    at = np.fft.rfftfreq(len(sound), 1 / RATE) + 1e-6
    return np.fft.irfft(spectrum / (1 + (low / at) ** (2 / soft)) / (1 + (at / high) ** (2 / soft)), len(sound))


def room(sound, length=1.6, wet=0.3, high=2600):
    size = int(length * RATE)
    tail = band(chance.normal(size=size), 150, high) * np.exp(-np.arange(size) / RATE / (length / 5))
    tail /= np.sqrt((tail**2).sum())
    whole = len(sound) + size
    echo = np.fft.irfft(np.fft.rfft(sound, whole) * np.fft.rfft(tail, whole), whole)
    return np.concatenate([sound, np.zeros(size)]) + echo * wet


def creak(length, slow, fast, body, jerks):
    # La madera roza a saltitos: un tren de golpes cuyo ritmo sube y baja, pasado por las resonancias de la tabla
    t = seconds(length)
    k = t / t[-1]
    pace = slow + (fast - slow) * np.sin(np.pi * k) ** 1.4 + 9 * np.sin(2 * np.pi * 1.7 * t) + 5 * np.sin(2 * np.pi * 4.3 * t + 1)
    turns = np.cumsum(np.maximum(pace, 6)) / RATE
    hits = np.flatnonzero(np.diff(np.floor(turns)) > 0)
    train = np.zeros(len(t))
    train[hits] = chance.uniform(0.55, 1.0, len(hits))
    out = np.zeros(len(t))
    ring = seconds(0.05)
    for note, force, last in body:
        shape = np.sin(2 * np.pi * note * ring) * np.exp(-ring / last)
        size = len(t) + len(ring)
        out += force * np.fft.irfft(np.fft.rfft(train, size) * np.fft.rfft(shape, size), size)[: len(t)]
    grip = 0.45 + 0.55 * np.clip(np.sin(2 * np.pi * jerks * k + 0.6), 0, 1) ** 0.6
    return out * np.sin(np.pi * k) ** 0.45 * grip




def rocker():
    return room(creak(0.55, 34, 74, [(240, 1.0, 0.012), (560, 0.7, 0.008), (980, 0.3, 0.005)], 1.0), 0.5, 0.15)


def slam():
    t = seconds(0.9)
    thump = np.sin(2 * np.pi * np.cumsum(58 + 90 * np.exp(-t / 0.03)) / RATE) * np.exp(-t / 0.12)
    board = sum(force * np.sin(2 * np.pi * note * t) * np.exp(-t / last) for note, force, last in ((182, 0.5, 0.07), (337, 0.35, 0.05), (611, 0.2, 0.03)))
    crack = band(chance.normal(size=len(t)), 200, 3200) * np.exp(-t / 0.018)
    latch = band(chance.normal(size=len(t)), 1500, 6000) * np.exp(-np.maximum(t - 0.07, 0) / 0.01) * (t > 0.07)
    return room(thump + board + crack * 0.8 + latch * 0.14, 1.8, 0.5, 1800)






MADE = {
    "portazo": (slam, 0.9),
    "mecedora": (rocker, 0.75),
}
for name, (make, peak) in MADE.items():
    data = make().astype(np.float32)
    tail = int(0.25 * RATE)
    data[-tail:] *= np.linspace(1, 0, tail, dtype=np.float32) ** 2
    data *= peak / np.abs(data).max()
    path = os.path.join(OUT, f"{name}.mp3")
    aud.Sound.buffer(np.ascontiguousarray(data[:, None]), RATE).write(path, aud.RATE_44100, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 64000, 16384)
    print(f"{name}: {os.path.getsize(path) / 1000:.0f} kB, {len(data) / RATE:.1f} s")
