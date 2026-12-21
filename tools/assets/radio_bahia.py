import os
import sys

import aud
import numpy as np

# La canción de la emisora Bahía Rosa, compuesta y tocada aquí nota a nota: verano, neones y sintetizadores de los ochenta
# blender -b -P tools/assets/radio_bahia.py
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "musica", "bahia-rosa.mp3"))
RATE = 44100
BPM = 106
BEAT = 60 / BPM
BAR = BEAT * 4
SWING = 0.012
chance = np.random.default_rng(84)
NAMES = {"C": 0, "C#": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}


def hz(note):
    name, octave = note[:-1], int(note[-1])
    return 440 * 2 ** ((NAMES[name] + (octave + 1) * 12 - 69) / 12)


def clock(length):
    return np.arange(int(length * RATE)) / RATE


def ends(sound, attack=0.004, release=0.03):
    a, r = int(attack * RATE), int(release * RATE)
    sound = sound.copy()
    if a:
        sound[:a] *= np.linspace(0, 1, a)
    if r:
        sound[-r:] *= np.linspace(1, 0, r) ** 1.5
    return sound


def band(sound, low, high, soft=0.4):
    spectrum = np.fft.rfft(sound)
    at = np.fft.rfftfreq(len(sound), 1 / RATE) + 1e-6
    return np.fft.irfft(spectrum / (1 + (low / at) ** (2 / soft)) / (1 + (at / high) ** (2 / soft)), len(sound))


class Track:
    def __init__(self, length):
        self.data = np.zeros((int(length * RATE), 2))

    def add(self, sound, at, gain=1.0, pan=0.0):
        start = int(at * RATE)
        if start >= len(self.data):
            return
        sound = sound[: len(self.data) - start]
        angle = (pan + 1) * np.pi / 4
        self.data[start : start + len(sound), 0] += sound * gain * np.cos(angle) * 1.414
        self.data[start : start + len(sound), 1] += sound * gain * np.sin(angle) * 1.414


def saw(freq, length, cut, detune=1.0, phase=0.0, pulse=None):
    # Diente de sierra por armónicos, con el filtro ya aplicado a cada uno: «cut» es la frecuencia de corte en el tiempo
    t = clock(length)
    turn = 2 * np.pi * (np.cumsum(freq * detune) / RATE if isinstance(freq, np.ndarray) else freq * detune * t) + phase
    base = float(np.max(freq)) * detune
    out = np.zeros(len(t))
    for k in range(1, max(2, int(min(9000, float(np.max(cut)) * 3) / base) + 1)):
        body = 1 / k if pulse is None else np.sin(np.pi * k * pulse) * 1.3 / k
        out += body * np.sin(k * turn) / (1 + (k * base / cut) ** 4)
    return out


# Instrumentos
def bass(note, length):
    t = clock(length)
    cut = 260 + 1500 * np.exp(-t / 0.07)
    f = hz(note)
    tone = saw(f, length, cut) * 0.7 + np.sin(2 * np.pi * f * t) * 0.65
    snap = band(chance.normal(size=len(t)), 900, 3200) * np.exp(-t / 0.006) * 0.18
    return ends((tone + snap) * np.exp(-t / 0.55), 0.002, 0.035)


def electric(note, length, force=1.0):
    t = clock(length + 0.5)
    f = hz(note)
    tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t / 0.05) * 0.22 * force
    body = np.sin(2 * np.pi * f * t + 1.15 * force * np.exp(-t / 0.45) * np.sin(2 * np.pi * f * t))
    second = np.sin(2 * np.pi * f * 1.003 * t + 0.5 * np.exp(-t / 0.3) * np.sin(2 * np.pi * f * 3 * t))
    fall = np.exp(-t / 0.9) * np.clip((length + 0.35 - t) / 0.35, 0, 1)
    return ends((body * 0.6 + second * 0.4 + tine) * fall, 0.002, 0.06)


def strings(note, length):
    t = clock(length + 0.7)
    cut = 900 + 900 * np.sin(np.pi * np.clip(t / (length + 0.7), 0, 1))
    voices = [saw(hz(note), length + 0.7, cut, d, p) for d, p in ((0.9945, 0.3), (1.0, 2.1), (1.0052, 4.4))]
    swell = np.clip(t / 0.35, 0, 1) * np.clip((length + 0.7 - t) / 0.7, 0, 1)
    return voices[0] * swell, voices[1] * swell, voices[2] * swell


def guitar(note, length, bright=1.0):
    # Cuerda pulsada y apagada con la palma
    f = hz(note)
    size = int(RATE / f)
    string = band(chance.normal(size=size * 4), 200, 5200 * bright)[size : size * 2]
    out = np.zeros(int(length * RATE))
    row = string / np.abs(string).max()
    for start in range(0, len(out), size):
        chunk = row[: len(out) - start]
        out[start : start + len(chunk)] = chunk
        row = (row * 0.5 + np.roll(row, 1) * 0.5) * 0.985
    t = clock(length)
    return ends(out * np.exp(-t / (length * 0.45)), 0.001, 0.01)


def lead(notes):
    # Una frase entera de un tirón: las notas se deslizan de una a otra y el vibrato llega tarde
    total = notes[-1][0] + notes[-1][2] + 0.25
    t = clock(total)
    freq, loud, wobble = np.full(len(t), hz(notes[0][1])), np.zeros(len(t)), np.zeros(len(t))
    for start, note, length in notes:
        a, b = int(start * RATE), min(len(t), int((start + length) * RATE))
        freq[a:] = hz(note)
        span = np.arange(b - a) / RATE
        loud[a:b] = np.clip(span / 0.025, 0, 1) * np.clip((length - span) / 0.05, 0, 1) * (0.82 + 0.18 * np.exp(-span / 0.12))
        wobble[a:b] = np.clip((span - 0.22) / 0.25, 0, 1)
    glide = int(0.022 * RATE)
    freq = np.exp(np.convolve(np.pad(np.log(freq), (glide, 0), "edge"), np.ones(glide) / glide, "valid")[: len(t)])
    freq = freq * (1 + 0.0075 * wobble * np.sin(2 * np.pi * 5.6 * t))
    cut = 1500 + 1700 * loud
    tone = saw(freq, total, cut) * 0.55 + saw(freq, total, cut, 1.004, 1.0, 0.32) * 0.5
    breath = band(chance.normal(size=len(t)), 1500, 5000) * 0.035
    return (tone + breath) * loud


# Batería
def kick():
    t = clock(0.38)
    return ends(np.sin(2 * np.pi * np.cumsum(47 + 120 * np.exp(-t / 0.022)) / RATE) * np.exp(-t / 0.13) + band(chance.normal(size=len(t)), 1500, 6000) * np.exp(-t / 0.004) * 0.25, 0.0005, 0.05)


def snare():
    # Reverberación de sala cortada de golpe, la caja de toda una década
    t = clock(0.34)
    skin = (np.sin(2 * np.pi * 186 * t) + 0.6 * np.sin(2 * np.pi * 278 * t)) * np.exp(-t / 0.055)
    wires = band(chance.normal(size=len(t)), 1100, 8500) * np.exp(-t / 0.07)
    hall = band(chance.normal(size=len(t)), 350, 5200) * 0.34 * np.clip((0.23 - t) / 0.02, 0, 1)
    return skin * 0.7 + wires * 0.6 + hall


def clap():
    t = clock(0.3)
    out = np.zeros(len(t))
    for at in (0, 0.011, 0.023):
        out += np.where(t >= at, np.exp(-(t - at) / 0.008), 0) * 0.7
    out += np.where(t >= 0.03, np.exp(-(t - 0.03) / 0.07), 0) * 0.6
    return band(chance.normal(size=len(t)), 850, 3400) * out


def hat(long=False):
    t = clock(0.26 if long else 0.06)
    metal = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (3170, 4230, 5410, 6890, 8230))
    return ends(band(metal * 0.16 + chance.normal(size=len(t)) * 0.6, 7000, 14000) * np.exp(-t / (0.1 if long else 0.018)), 0.0005, 0.02)


def shaker():
    t = clock(0.09)
    return band(chance.normal(size=len(t)), 5000, 11000) * np.sin(np.pi * t / t[-1]) ** 2


def drum(pitch, last=0.2, bend=0.35):
    t = clock(last * 3)
    return ends(np.sin(2 * np.pi * np.cumsum(pitch * (1 + bend * np.exp(-t / 0.03))) / RATE) * np.exp(-t / last) + band(chance.normal(size=len(t)), 400, 2400) * np.exp(-t / 0.01) * 0.2, 0.001, 0.04)


def bell():
    t = clock(0.22)
    return ends((np.sign(np.sin(2 * np.pi * 562 * t)) + np.sign(np.sin(2 * np.pi * 845 * t))) * 0.3 * np.exp(-t / 0.06), 0.001, 0.02)


VERSE = [("D", ["F3", "A3", "C4", "E4"]), ("G", ["F3", "A3", "B3", "E4"]), ("C", ["E3", "G3", "B3", "D4"]), ("A", ["E3", "G3", "C4", "D4"])]
CHORUS = [("F", ["E3", "A3", "C4", "G4"]), ("G", ["F3", "B3", "D4", "G4"]), ("E", ["D3", "G3", "B3", "E4"]), ("A", ["C4", "E4", "G4", "B4"])]
TURN = [("F", ["E3", "A3", "C4", "G4"]), ("G", ["F3", "B3", "D4", "A4"]), ("C", ["E3", "G3", "B3", "D4"]), ("C", ["E3", "G3", "C4", "E4"])]
BRIDGE = [("Bb", ["D3", "F3", "A3", "C4"]), ("Bb", ["D3", "F3", "A3", "C4"]), ("A", ["E3", "G3", "C4", "D4"]), ("A", ["E3", "G3", "C#4", "F4"])]
# Cada parte: acordes y lo que suena en ella
SONG = [
    ("intro", VERSE, {"pads", "shaker", "keys"}),
    ("estrofa", VERSE + VERSE, {"drums", "bass", "keys", "shaker", "congas", "riff"}),
    ("estribillo", CHORUS + TURN, {"drums", "bass", "keys", "pads", "guitar", "clap", "lead", "congas"}),
    ("estrofa", VERSE + VERSE, {"drums", "bass", "keys", "guitar", "congas", "shaker", "riff", "pads"}),
    ("puente", BRIDGE, {"pads", "keys", "bass", "toms"}),
    ("estribillo", CHORUS + TURN + CHORUS + TURN, {"drums", "bass", "keys", "pads", "guitar", "clap", "lead", "congas", "bell"}),
    ("final", VERSE, {"pads", "keys", "shaker", "bass"}),
]
# Melodías en tiempos desde el principio de la parte: [cuándo, nota, cuánto]
HOOK = [
    [(0.0, "E5", 0.75), (0.75, "G5", 0.75), (1.5, "A5", 1.25), (3.0, "G5", 0.5), (3.5, "E5", 0.5), (4.0, "D5", 1.5), (5.5, "E5", 0.5), (6.0, "G5", 1.6)],
    [(8.0, "B5", 0.75), (8.75, "A5", 0.75), (9.5, "G5", 1.0), (11.0, "E5", 0.5), (11.5, "G5", 0.5), (12.0, "E5", 3.2)],
    [(16.0, "E5", 0.75), (16.75, "G5", 0.75), (17.5, "A5", 1.25), (19.0, "B5", 0.5), (19.5, "C6", 0.5), (20.0, "B5", 1.5), (21.5, "A5", 0.5), (22.0, "G5", 1.6)],
    [(24.0, "E5", 0.5), (24.5, "D5", 0.5), (25.0, "C5", 1.5), (27.0, "D5", 0.5), (27.5, "E5", 0.5), (28.0, "G5", 3.0)],
]
RIFF = [(0.5, "A4", 0.25), (1.0, "C5", 0.25), (1.5, "D5", 0.5), (2.75, "C5", 0.25), (3.0, "A4", 0.5), (8.5, "G4", 0.25), (9.0, "B4", 0.25), (9.5, "D5", 0.5), (10.75, "E5", 0.25), (11.0, "D5", 0.75)]
GROOVE = [(0, 0.5), (0.75, 0.22), (1.5, 0.4), (2.25, 0.22), (2.5, 0.4), (3.5, 0.35)]


def play():
    bars = sum(len(chords) for _, chords, _ in SONG)
    total = bars * BAR + 3
    tracks = {name: Track(total) for name in ("drums", "bass", "keys", "pads", "guitar", "lead", "wet")}
    kicks = []
    once = {"kick": kick(), "snare": snare(), "clap": clap(), "hat": hat(), "open": hat(True), "shaker": shaker(), "bell": bell()}
    congas = {"high": drum(330, 0.09, 0.12), "low": drum(225, 0.13, 0.12), "slap": drum(420, 0.04, 0.05)}
    at = 0.0
    for part, chords, on in SONG:
        for i, (root, notes) in enumerate(chords):
            start, last = at + i * BAR, i == len(chords) - 1
            beat = lambda b: start + b * BEAT + (SWING if (b * 4) % 2 == 1 else 0)
            if "drums" in on:
                pattern = [0, 1.5, 2.5] if i % 2 == 0 else [0, 1.75, 2.5, 3.75]
                for b in pattern:
                    tracks["drums"].add(once["kick"], beat(b), 0.95)
                    kicks.append(beat(b))
                for b in (1, 3):
                    tracks["drums"].add(once["snare"], beat(b), 0.72)
                for b in np.arange(0, 4, 0.25):
                    accent = 0.3 if b % 1 == 0.5 else 0.17
                    tracks["drums"].add(once["hat"], beat(b), accent * chance.uniform(0.85, 1.1), 0.18)
                tracks["drums"].add(once["open"], beat(3.5 if i % 2 else 1.5), 0.2, 0.18)
                if last:
                    for k, pitch in enumerate((210, 210, 165, 165, 125, 98)):
                        tracks["drums"].add(drum(pitch, 0.2), beat(2.5 + k * 0.25), 0.5, -0.5 + k * 0.2)
                        tracks["wet"].add(drum(pitch, 0.2), beat(2.5 + k * 0.25), 0.2, -0.5 + k * 0.2)
            if "clap" in on:
                for b in (1, 3):
                    tracks["drums"].add(once["clap"], beat(b), 0.42, -0.1)
                    tracks["wet"].add(once["clap"], beat(b), 0.18)
            if "shaker" in on:
                for b in np.arange(0, 4, 0.25):
                    tracks["drums"].add(once["shaker"], beat(b), (0.14 if b % 0.5 else 0.08) * chance.uniform(0.8, 1.15), -0.35)
            if "congas" in on:
                for b, which, force in ((0.75, "high", 0.3), (1.5, "slap", 0.22), (2.0, "high", 0.2), (2.75, "low", 0.34), (3.0, "low", 0.3), (3.5, "high", 0.26)):
                    tracks["drums"].add(congas[which], beat(b), force * 0.8, 0.45)
                    tracks["wet"].add(congas[which], beat(b), force * 0.22, 0.45)
            if "bell" in on:
                for b in (0, 1, 2, 3):
                    tracks["drums"].add(once["bell"], beat(b), 0.075, -0.4)
            if "toms" in on and i == len(chords) - 1:
                for k, pitch in enumerate((240, 240, 200, 200, 160, 160, 120, 90)):
                    tracks["drums"].add(drum(pitch, 0.24), beat(2 + k * 0.25), 0.55, -0.6 + k * 0.17)
                    tracks["wet"].add(drum(pitch, 0.24), beat(2 + k * 0.25), 0.3, -0.6 + k * 0.17)
            if "bass" in on:
                low, high = f"{root}{2 if root in ('C', 'D', 'E', 'F') else 1}", f"{root}{3 if root in ('C', 'D', 'E', 'F') else 2}"
                if part in ("puente", "final"):
                    tracks["bass"].add(bass(low, BAR * 0.92), beat(0), 0.62)
                else:
                    for k, (b, length) in enumerate(GROOVE):
                        tracks["bass"].add(bass(high if k in (1, 3) else low, length * BEAT * 1.5), beat(b), 0.72 if k == 0 else 0.6)
            if "keys" in on:
                hits = [(0, 1.4, 1.0), (1.5, 0.9, 0.75), (2.75, 1.0, 0.85)] if part not in ("intro", "puente", "final") else [(0, 3.6, 0.9)]
                for b, length, force in hits:
                    for k, note in enumerate(notes):
                        sound = electric(note, length * BEAT, force)
                        tracks["keys"].add(sound, beat(b) + k * 0.006, 0.15 * force, -0.3 + k * 0.2)
                        tracks["wet"].add(sound, beat(b) + k * 0.006, 0.05 * force, 0.3 - k * 0.2)
            if "pads" in on:
                for k, note in enumerate(notes):
                    for voice, pan in zip(strings(note, BAR), (-0.8, 0.0, 0.8)):
                        tracks["pads"].add(voice, start, 0.05, pan)
                        tracks["wet"].add(voice, start, 0.02, -pan)
            if "guitar" in on:
                for b in (0.5, 0.75, 1.25, 2.0, 2.5, 3.25, 3.75):
                    for note in notes[1:]:
                        up = note[:-1] + str(int(note[-1]) + 1)
                        tracks["guitar"].add(guitar(up, 0.09 if b % 0.5 else 0.15), beat(b) + chance.uniform(0, 0.004), 0.62, -0.55)
        if "lead" in on:
            for turn in range(len(chords) // 8):
                for phrase in HOOK:
                    first = phrase[0][0]
                    sound = lead([((b - first) * BEAT, note, length * BEAT) for b, note, length in phrase])
                    when = at + turn * 8 * BAR + first * BEAT
                    tracks["lead"].add(sound, when, 0.23, 0.05)
                    tracks["wet"].add(sound, when, 0.1)
                    for echo in (1, 2, 3):
                        tracks["lead"].add(band(sound, 400, 2600), when + echo * BEAT * 0.75, 0.085 / echo, -0.6 if echo % 2 else 0.6)
        if "riff" in on:
            for turn in range(len(chords) // 4):
                for b, note, length in RIFF:
                    sound = electric(note, length * BEAT, 1.2) + 0.5 * electric(note[:-1] + str(int(note[-1]) + 1), length * BEAT, 0.8)
                    tracks["keys"].add(sound, at + (turn * 16 + b) * BEAT, 0.15, 0.3)
                    tracks["wet"].add(sound, at + (turn * 16 + b) * BEAT, 0.09, -0.3)
        at += len(chords) * BAR
    return tracks, kicks, at


def hall(data, length=2.2):
    size = int(length * RATE)
    fall = np.exp(-np.arange(size) / RATE / (length / 5.5))
    out = np.zeros_like(data)
    for side in (0, 1):
        tail = band(chance.normal(size=size), 260, 5200) * fall
        tail[: int(0.018 * RATE)] = 0
        tail /= np.sqrt((tail**2).sum())
        whole = len(data) + size
        out[:, side] = np.fft.irfft(np.fft.rfft(data[:, side], whole) * np.fft.rfft(tail, whole), whole)[: len(data)]
    return out


tracks, kicks, end = play()
length = len(tracks["bass"].data)
# Los colchones y el bajo respiran con el bombo
duck = np.ones(length)
fall = 1 - 0.42 * np.exp(-clock(0.3) / 0.09)
for one in kicks:
    a = int(one * RATE)
    duck[a : a + len(fall)] = np.minimum(duck[a : a + len(fall)], fall[: length - a])
for name in ("pads", "bass", "guitar", "keys"):
    tracks[name].data *= (duck if name != "keys" else duck**0.4)[:, None]
levels = {"drums": 0.8, "bass": 0.56, "keys": 1.05, "pads": 0.8, "guitar": 0.9, "lead": 1.2}
mix = sum(tracks[name].data * level for name, level in levels.items()) + hall(tracks["wet"].data) * 0.85
if "--partes" in sys.argv:
    for name, level in levels.items():
        print(f"{name}: {20 * np.log10(np.sqrt((tracks[name].data ** 2).mean()) * level + 1e-9):.1f} dB")
mix = np.stack([band(mix[:, side], 32, 15000) for side in (0, 1)], axis=1)
mix *= 0.22 / np.sqrt((mix**2).mean())
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
stop = int((end + 1.5) * RATE)
mix = mix[:stop]
out = int(2.5 * RATE)
mix[-out:] *= np.linspace(1, 0, out)[:, None] ** 1.5
# Al mismo volumen que las demás canciones de la radio
mix *= 10 ** (-21.9 / 20) / np.sqrt((mix**2).mean())
aud.Sound.buffer(np.ascontiguousarray(mix.astype(np.float32)), RATE).write(OUT, aud.RATE_44100, aud.CHANNELS_STEREO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 128000, 16384)
print(f"bahia-rosa: {os.path.getsize(OUT) / 1000:.0f} kB, {len(mix) / RATE:.1f} s, RMS {20 * np.log10(np.sqrt((mix ** 2).mean())):.1f} dB")
