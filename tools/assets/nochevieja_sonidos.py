import os

import aud
import numpy as np

# Los sonidos de Nochevieja que no son de la torre, hechos aquí: el carrillón de la bola, los fuegos artificiales y el brindis
# blender -b -P tools/assets/nochevieja_sonidos.py
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "audio", "nochevieja"))
RATE = 44100
chance = np.random.default_rng(2027)
# Parciales de una campana de iglesia: cuánto suben sobre la nota, su fuerza y lo que duran
BELL = [(0.5, 0.35, 1.5), (1.0, 0.7, 1.0), (1.183, 0.45, 0.8), (1.506, 0.28, 0.6), (2.0, 0.9, 0.5), (2.514, 0.28, 0.34), (2.662, 0.24, 0.3), (3.011, 0.26, 0.24), (4.166, 0.16, 0.16), (5.433, 0.1, 0.1)]


def silence(seconds):
    return np.zeros(int(seconds * RATE))


def mix(into, sound, at, gain=1.0):
    start = int(at * RATE)
    end = min(len(into), start + len(sound))
    into[start:end] += sound[: end - start] * gain


def bell(note, seconds, ring=1.6):
    t = np.arange(int(seconds * RATE)) / RATE
    out = np.zeros(len(t))
    for ratio, force, last in BELL:
        for detune in (0.9994, 1.0007):
            out += 0.5 * force * np.sin(2 * np.pi * note * ratio * detune * t + chance.uniform(0, 6.28)) * np.exp(-t / (ring * last))
    return out * np.minimum(1, t / 0.002)


def band(sound, low, high, soft=0.4):
    spectrum = np.fft.rfft(sound)
    at = np.fft.rfftfreq(len(sound), 1 / RATE) + 1e-6
    keep = 1 / (1 + (low / at) ** (2 / soft)) / (1 + (at / high) ** (2 / soft))
    return np.fft.irfft(spectrum * keep, len(sound))


def room(sound, seconds=2.4, wet=0.3, high=3600):
    size = int(seconds * RATE)
    tail = band(chance.normal(size=size), 180, high) * np.exp(-np.arange(size) / RATE / (seconds / 5))
    tail /= np.sqrt((tail**2).sum())
    length = len(sound) + size
    echo = np.fft.irfft(np.fft.rfft(sound, length) * np.fft.rfft(tail, length), length)[: len(sound)]
    return sound + echo * wet


def carillon():
    out = silence(3.6)
    notes = [1760, 1661, 1480, 1319, 1175, 1109, 988, 880, 831, 740, 659, 587, 554, 494]
    for i, note in enumerate(notes):
        mix(out, bell(note, 1.6, 0.5), 0.02 + i * 0.13, 0.45)
    return room(out, 1.8, 0.35)


def launch():
    t = np.arange(int(1.25 * RATE)) / RATE
    push = band(chance.normal(size=len(t)), 300, 2600) * np.exp(-t / 0.16)
    pitch = 900 + 1500 * (t / t[-1]) ** 0.7 + 25 * np.sin(2 * np.pi * 13 * t)
    whistle = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.sin(np.pi * t / t[-1]) ** 1.5
    air = band(chance.normal(size=len(t)), 1200, 6000) * np.sin(np.pi * t / t[-1])
    return push * 0.9 + whistle * 0.16 + air * 0.12


def burst(low, crackle):
    out = silence(3.2)
    t = np.arange(len(out)) / RATE
    thump = np.sin(2 * np.pi * np.cumsum(low * (0.55 + 0.9 * np.exp(-t / 0.05))) / RATE) * np.exp(-t / 0.28)
    crack = band(chance.normal(size=len(t)), 90, 2400) * (np.exp(-t / 0.05) + 0.3 * np.exp(-t / 0.4))
    out += thump * 1.1 + crack * 0.5
    # El chisporroteo de después: chasquidos sueltos, cada vez menos
    for _ in range(crackle):
        at = 0.22 + chance.gamma(2.2, 0.3)
        if at > 2.6:
            continue
        size = int(chance.uniform(0.004, 0.012) * RATE)
        click = band(chance.normal(size=size * 4), 1800, 8000)[:size] * np.exp(-np.arange(size) / (size / 4))
        mix(out, click, at, chance.uniform(0.12, 0.4) * np.exp(-at / 1.4))
    return room(out, 3.0, 0.45, 1600)


def toast():
    out = silence(3.0)
    t = np.arange(int(0.09 * RATE)) / RATE
    mix(out, np.sin(2 * np.pi * (420 * t - 1500 * t**2)) * np.exp(-t / 0.018) + band(chance.normal(size=len(t)), 400, 3000) * np.exp(-t / 0.008) * 0.5, 0.05, 1.0)
    for at, note in ((0.85, 2150), (0.93, 2480), (1.5, 2310)):
        ring = np.arange(int(1.4 * RATE)) / RATE
        glass = sum(force * np.sin(2 * np.pi * note * ratio * ring) * np.exp(-ring / last) for ratio, force, last in ((1, 0.6, 0.5), (1.003, 0.4, 0.45), (2.31, 0.35, 0.2), (4.1, 0.2, 0.08)))
        mix(out, glass, at, 0.4)
    return room(out, 1.2, 0.2, 7000)


def save(name, sound, peak=0.85):
    fade = int(0.25 * RATE)
    sound = sound * (peak / np.abs(sound).max())
    sound[-fade:] *= np.linspace(1, 0, fade) ** 1.5
    path = os.path.join(OUT, f"{name}.mp3")
    aud.Sound.buffer(np.ascontiguousarray(sound.astype(np.float32)[:, None]), RATE).write(path, aud.RATE_44100, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 80000, 16384)
    print(f"{name}: {os.path.getsize(path) / 1000:.0f} kB, {len(sound) / RATE:.1f} s")


os.makedirs(OUT, exist_ok=True)
save("carrillon", carillon())
save("cohete", launch(), 0.6)
save("fuego-1", burst(62, 60))
save("fuego-2", burst(78, 160))
save("fuego-3", burst(52, 25))
save("brindis", toast())
