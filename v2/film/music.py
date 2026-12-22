"""The soundtrack of the film: an original little waltz, a crowd and some cameras, all synthesized.

At 180 beats per minute one beat is 10 frames and one bar is exactly a second, so cuts fall on the beat.
Usage: python3 music.py music.wav      (needs numpy and scipy)
"""
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 48000
LENGTH = 16.5                       # seconds, the same as the shots in film.js together
N = int(RATE * LENGTH)
BEAT = 1 / 3
FPS = 30
rng = np.random.default_rng(711)    # after the room

music, room, effects = (np.zeros((N, 2)) for _ in range(3))
now = np.arange(N) / RATE


# --- Tools ---------------------------------------------------------------------
def note(name):
    """'C#4' as a MIDI number."""
    return {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[name[0]] + ('#' in name) + 12 * (int(name[-1]) + 1)


def hertz(name):
    return 440 * 2 ** ((note(name) - 69) / 12)


def put(track, at, sound, gain=1.0, pan=0.0):
    """Adds a sound to a track; pan goes from -1 (left) to 1 (right)."""
    start = int(at * RATE)
    sound = sound[:max(0, N - start)] * gain
    track[start:start + len(sound), 0] += sound * np.cos((pan + 1) * np.pi / 4)
    track[start:start + len(sound), 1] += sound * np.sin((pan + 1) * np.pi / 4)


def filtered(sound, kind, frequency):
    return sosfilt(butter(2, frequency, kind, fs=RATE, output='sos'), sound)


def noise(seconds):
    return rng.uniform(-1, 1, int(RATE * seconds))


# --- Instruments ------------------------------------------------------------------
def pluck(name, seconds=1.2, brightness=0.5):
    """A string (Karplus-Strong): a burst of noise that goes round and round, and gets duller every time."""
    period, n = int(RATE / hertz(name)), int(RATE * seconds)
    string = filtered(rng.uniform(-1, 1, period + 64), 'low', 2000 + 7000 * brightness)[64:]
    string -= string.mean()
    out = np.zeros(n)
    for i in range(0, n, period):
        k = min(period, n - i)
        out[i:i + k] = string[:k]
        string = 0.996 * (0.5 * string + 0.5 * np.roll(string, 1))
    out *= np.minimum(1, np.arange(n) / 60) * np.linspace(1, 0, n) ** 0.5
    return out / np.abs(out).max()


def accordion(name, seconds):
    """Three reeds, slightly out of tune with each other, as in musette."""
    n = int(RATE * (seconds + 0.09))
    t, out = np.arange(n) / RATE, 0
    for cents in (-9, 0, 10):
        vibrato = 1 + 0.003 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.25)
        phase = 2 * np.pi * np.cumsum(440 * 2 ** ((note(name) - 69) / 12) * 2 ** (cents / 1200) * vibrato) / RATE
        out = out + sum(np.sin(k * phase) * level for k, level in ((1, 1), (2, 0.55), (3, 0.42), (4, 0.2), (5, 0.14), (6, 0.07)))
    return out * (np.minimum(1, t / 0.028) * np.clip((seconds + 0.09 - t) / 0.09, 0, 1)) / 5


def bell(name, seconds=1.4):
    t = np.arange(int(RATE * seconds)) / RATE
    return sum(np.sin(2 * np.pi * hertz(name) * ratio * t) * level * np.exp(-t * decay)
               for ratio, level, decay in ((1, 1, 3.2), (2.76, 0.45, 6), (5.4, 0.2, 11)))


def thud(frequency):
    t = np.arange(int(RATE * 0.28)) / RATE
    return (np.sin(2 * np.pi * (frequency * t + 2.2 * (1 - np.exp(-t * 32)))) * np.exp(-t * 15)
            + 0.25 * filtered(noise(0.28), 'low', 900) * np.exp(-t * 45))


def shutter():
    click = filtered(noise(0.09), 'band', [2200, 7500])
    t = np.arange(len(click)) / RATE
    return click * (np.exp(-t * 170) + 0.8 * np.where(t > 0.045, np.exp(-(t - 0.045) * 150), 0))


# --- Ways of playing ------------------------------------------------------------------
def chord(at, names, gain):
    for i, name in enumerate(names):
        put(music, at + 0.004 * i, pluck(name, 1.4, 0.8), gain, -0.4 + 0.8 * i / len(names))


def broken_chord(at, names, gain):
    for beat, name in enumerate(names):
        put(music, at + beat * BEAT, pluck(name, 1.6, 0.3), gain, -0.3 + 0.3 * beat)


def oom_pah_pah(at, bass, names):
    put(music, at, pluck(bass, 0.9, 0.35), 0.27 * 1.5, -0.1)
    for beat in (1, 2):
        for i, name in enumerate(names):
            put(music, at + beat * BEAT + 0.005 * i, pluck(name, 0.42, 0.6), 0.27 * 0.55, -0.35 + 0.35 * i)


def tune(at, melody, gain):
    """Notes separated by spaces, each with its length in beats: 'A4:1 C5:0.5'."""
    for name, beats in (part.split(':') for part in melody.split()):
        put(music, at, accordion(name, float(beats) * BEAT - 0.03), gain, 0.08)
        at += float(beats) * BEAT


# --- The score ----------------------------------------------------------------------------
# 0 to 4 seconds: alone with her, and then the crowd turns up
for bar, names in enumerate((['A2', 'E3', 'C4'], ['A2', 'E3', 'C4'], ['D3', 'A3', 'F4'], ['E3', 'B3', 'G#4'])):
    broken_chord(bar, names, 0.2)
tune(0, 'E5:2 C5:1 B4:2 A4:1 D5:2 F5:1 E5:2.7', 0.15)

# 4 to 6: the title lands
for beat, names in enumerate((['A2', 'E3', 'A3', 'C4'], ['A2', 'E3', 'C4', 'E4'], ['E3', 'B3', 'E4', 'G#4'])):
    chord(4 + beat * BEAT, names, 0.3)
    put(effects, 4 + beat * BEAT, thud(62), 0.5)
tune(5, 'E5:0.5 D#5:0.5 E5:0.5 G#5:0.5 B5:1', 0.13)
put(music, 5, pluck('E2', 1, 0.4), 0.4)

# 6 to 10: pushing
oom_pah_pah(6, 'A2', ['C4', 'E4', 'A4'])
oom_pah_pah(7, 'D3', ['D4', 'F4', 'A4'])
oom_pah_pah(8, 'G2', ['B3', 'D4', 'G4'])
oom_pah_pah(9, 'C3', ['C4', 'E4', 'G4'])
tune(6, 'A5:1 E5:1 C5:1 D5:1 F5:1 A5:1 G5:1 D5:1 B4:1 C5:1 E5:1 G5:1', 0.14)

# 10 to 11: almost
put(music, 10, pluck('E2', 1, 0.5), 0.42)
tune(10, 'G#4:0.5 B4:0.5 D5:0.5 E5:0.5 G#5:0.5 B5:0.5', 0.15)
for i in range(12):
    put(music, 10 + i / 12, pluck('E4', 0.2, 0.7), 0.05 + 0.013 * i, -0.3)

# 11: touché
chord(11, ['A2', 'E3', 'A3', 'C4', 'E4', 'A4'], 0.34)
put(music, 11, accordion('A5', 0.28), 0.17, 0.08)
put(music, 11, accordion('E5', 0.28), 0.12, -0.1)
put(effects, 11, thud(52), 0.8)
cymbal = filtered(noise(1.3), 'high', 4200)
put(effects, 11, cymbal * np.exp(-np.arange(len(cymbal)) / RATE * 4.5), 0.17)

# 12 to 16.5: just the two of you
for bar, names in ((12, ['F2', 'C3', 'A3']), (13, ['D3', 'A3', 'F4']), (14, ['E3', 'B3', 'G#4']), (15, ['A2', 'E3', 'C#4'])):
    broken_chord(bar, names, 0.21)
tune(12, 'A4:1 C5:1 F5:1 E5:2 D5:1 B4:1 D5:1 G#4:1 A4:4', 0.14)
chord(16, ['A2', 'E3', 'A3', 'C#4', 'E4'], 0.2)
put(effects, 15.03, bell('E6'), 0.13, 0.2)     # the wink
put(effects, 15.12, bell('A6'), 0.1, 0.3)

# --- The crowd: a few dozen voices saying nothing in particular ---------------------------------
murmur = np.zeros((N, 2))
for _ in range(34):
    pitch = rng.uniform(95, 235)
    steps = np.arange(0, LENGTH + 1, 0.35)
    melody = np.interp(now, steps, 1 + 0.13 * rng.standard_normal(len(steps)))
    throat = (np.cumsum(pitch * melody) / RATE % 1) - 0.5 + 0.12 * rng.uniform(-1, 1, N)
    syllables = np.arange(0, LENGTH + 1, rng.uniform(0.13, 0.21))
    loudness = np.interp(now, syllables, np.clip(rng.uniform(-0.5, 1, len(syllables)), 0, 1))
    loudness = loudness * np.interp(now, syllables[::6], rng.random(len(syllables[::6])) > 0.4)
    low, high = rng.uniform(380, 750), rng.uniform(950, 1900)
    voice = filtered(throat, 'band', [low * 0.8, low * 1.25]) + 0.5 * filtered(throat, 'band', [high * 0.88, high * 1.14])
    put(murmur, 0, voice * loudness, 1, rng.uniform(-0.9, 0.9))
murmur /= np.sqrt((murmur ** 2).mean())
# It swells when the camera backs away, and drops dead when you touch the railing
room += murmur * np.interp(now, [0, 1.1, 2.4, 3.9, 4, 5.9, 6.1, 10.9, 11.0, 11.04], [0, 0, 0.05, 0.055, 0.02, 0.02, 0.05, 0.062, 0.062, 0])[:, None]

for at in (1.62, 1.95, 2.31, 2.52, 2.9, 3.13, 3.47, 3.72, 6.3, 6.8, 7.5, 8.05, 9.5, 10.1, 10.35, 10.6):
    put(effects, at, shutter(), rng.uniform(0.1, 0.22), rng.uniform(-0.8, 0.8))
for frame in (182, 200, 226):                  # the bumps in "push"
    put(effects, frame / FPS, thud(88), 0.34, 0.1)
for frame in (255, 295):                       # the two pardons
    put(effects, frame / FPS, bell('E6', 0.7), 0.1)
    put(effects, frame / FPS + 0.11, bell('C6', 0.8), 0.1)

# --- Mixing: a bit of museum around it, gentle limiting, fade out ---------------------------------
echo = filtered(noise(1.1), 'low', 4200) * np.exp(-np.arange(int(RATE * 1.1)) / RATE * 5.2)
echo /= np.sqrt((echo ** 2).sum())
dry = music + 0.8 * effects
wet = np.stack([fftconvolve(dry[:, side], np.roll(echo, side * 37))[:N] for side in (0, 1)], 1)
mix = filtered((dry + 0.2 * wet + room).T, 'high', 35).T
mix = np.tanh(mix * 1.15) * np.minimum(1, (LENGTH - now) / 0.35)[:, None]
mix *= 0.84 / np.abs(mix).max()
wavfile.write(sys.argv[1], RATE, (mix * 32767).astype(np.int16))
