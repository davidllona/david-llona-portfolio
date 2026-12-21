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
