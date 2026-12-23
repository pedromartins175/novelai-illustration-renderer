#!/usr/bin/env python3
"""Makes the game window's sounds (godot/sfx/*.wav) from nothing but arithmetic: no recording, no sample of anyone
else's is used. Run it again after changing a sound:  python3 godot/tools/make_sounds.py
Loops are made to join without a click; everything is 22.05 kHz, 16 bit, mono."""
import os, wave
import numpy as np
from scipy import signal

SR = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sfx')
rng = np.random.default_rng(175)


def t_of(dur): return np.arange(int(SR * dur)) / SR
def white(n): return rng.standard_normal(n)
def brown(n):
    x = np.cumsum(white(n)); x -= np.linspace(x[0], x[-1], n); return x / (np.abs(x).max() + 1e-9)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, order=2): return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def norm(x, peak): return x * (peak / (np.abs(x).max() + 1e-9))
def env(n, a, r, hold=1.0):
    """attack a seconds, release r seconds, flat in between"""
    e = np.ones(n) * hold; na = max(1, int(a * SR)); nr = max(1, int(r * SR))
    e[:na] *= np.linspace(0, 1, na) ** 0.7; e[-nr:] *= np.linspace(1, 0, nr) ** 1.5; return e
def lfo(n, rate, depth, phase=0.0): return 1.0 - depth * 0.5 * (1 + np.sin(2 * np.pi * rate * np.arange(n) / SR + phase))
def loop(x, fade=0.6):
    """the end is faded into the beginning, so the loop has no seam"""
    nf = int(fade * SR); body = x[:-nf].copy(); tail = x[-nf:]
    w = np.linspace(0, 1, nf); body[:nf] = body[:nf] * np.sqrt(w) + tail * np.sqrt(1 - w); return body
def save(name, x, peak=0.8):
    x = norm(np.asarray(x, dtype=np.float64), peak)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    return x
def place(x, y, at):
    i = int(at * SR); j = min(len(x), i + len(y)); x[i:j] += y[:j - i]


# ---------------------------------------------------------------- the street and the rooms (loops)
def city(dur, night):
    n = int(SR * (dur + 0.6))
    x = 0.9 * lp(brown(n), 140) * lfo(n, 0.11, 0.35) + 0.06 * bp(white(n), 500, 2600) * lfo(n, 0.07, 0.5, 1.0)   # far traffic, air
    for k in range(2 if night else 4):                                    # a car somewhere, coming and going
        d = rng.uniform(2.5, 4.0); m = int(d * SR); car = bp(white(m), 120, 700) * np.sin(np.pi * np.arange(m) / m) ** 3
        place(x, car * rng.uniform(0.10, 0.2) * (0.6 if night else 1.0), rng.uniform(0, dur - d))
    if night:
        tt = np.arange(n) / SR                                            # the hum of signs and transformers
        x += 0.016 * (np.sin(2 * np.pi * 100 * tt) + 0.5 * np.sin(2 * np.pi * 200 * tt + 1) + 0.3 * np.sin(2 * np.pi * 300 * tt + 2)) * lfo(n, 0.5, 0.2)
        for start in np.arange(0.3, dur - 1.0, 1.35):                     # a cricket: three quick pulses, a rest
            for p in range(3):
                m = int(0.035 * SR); tt2 = np.arange(m) / SR
                place(x, 0.035 * np.sin(2 * np.pi * 4300 * tt2) * np.sin(np.pi * np.arange(m) / m) ** 2 * (1 + 0.8 * np.sin(2 * np.pi * 60 * tt2)), start + p * 0.055 + rng.uniform(-0.004, 0.004))
    else:
        for k in range(3):                                                # a bird: a short sliding whistle, twice or thrice
            at = rng.uniform(0.5, dur - 1.2); f0 = rng.uniform(2900, 4200)
            for p in range(int(rng.integers(2, 4))):
                m = int(0.09 * SR); tt2 = np.arange(m) / SR
                place(x, 0.03 * np.sin(2 * np.pi * (f0 * tt2 + rng.uniform(2500, 6000) * tt2 ** 2)) * np.sin(np.pi * np.arange(m) / m) ** 2, at + p * 0.16)
    return loop(x)

def rain(dur):
    n = int(SR * (dur + 0.6))
    x = 0.5 * bp(white(n), 700, 8000) * lfo(n, 0.23, 0.18) + 0.35 * bp(white(n), 250, 1200) * lfo(n, 0.13, 0.25, 2.0)
    for k in range(int(dur * 60)):                                        # single drops on something near
        m = int(rng.uniform(0.004, 0.012) * SR); place(x, hp(white(m), 2500) * np.exp(-np.arange(m) / (m / 4)) * rng.uniform(0.15, 0.6), rng.uniform(0, dur))
    return loop(x)

def room(dur):
    n = int(SR * (dur + 0.6)); tt = np.arange(n) / SR
    x = 0.5 * lp(brown(n), 220) + 0.05 * bp(white(n), 300, 1800)          # ventilation
    x += 0.05 * (np.sin(2 * np.pi * 60 * tt) + 0.4 * np.sin(2 * np.pi * 120 * tt + 0.7) + 0.15 * np.sin(2 * np.pi * 180 * tt)) * lfo(n, 0.3, 0.15)  # a fridge
    return loop(x)

def wind(dur):
    n = int(SR * (dur + 0.6)); w = white(n); x = np.zeros(n); block = 2048
    for i in range(0, n - block, block // 2):                             # a whistle that wanders
        c = 420 + 260 * np.sin(2 * np.pi * 0.09 * i / SR) + 140 * np.sin(2 * np.pi * 0.23 * i / SR + 1)
        x[i:i + block] += bp(w[i:i + block], c * 0.7, c * 1.5) * np.hanning(block)
    return loop(x * lfo(n, 0.17, 0.4) + 0.5 * lp(brown(n), 160))


# ---------------------------------------------------------------- steps, jumps, landings
def step(hard):
    n = int(0.11 * SR); k = np.arange(n)
    thump = lp(white(n), 260) * np.exp(-k / (0.018 * SR))
    click = bp(white(n), 1400, 4200) * np.exp(-k / (0.006 * SR)) * hard
    scuff = bp(white(n), 500, 2000) * np.exp(-((k - 0.03 * SR) / (0.02 * SR)) ** 2) * 0.25
    return thump * 1.2 + click * 0.5 + scuff

def whoosh(dur, f_from, f_top, f_to):
    n = int(dur * SR); w = white(n); x = np.zeros(n); block = 512
    for i in range(0, n - block, block // 2):
        p = i / n; c = (f_from + (f_top - f_from) * p * 2) if p < 0.5 else (f_top + (f_to - f_top) * (p - 0.5) * 2)
        x[i:i + block] += bp(w[i:i + block], c * 0.6, c * 1.6) * np.hanning(block)
    return x * np.sin(np.pi * np.arange(n) / n) ** 1.5

def whistle():
    """someone calling from far off without a voice: two short notes blown through the fingers"""
    out = np.zeros(int(0.62 * SR))
    for at, dur, f0, f1 in [(0.0, 0.2, 1750, 2350), (0.27, 0.3, 2400, 1850)]:
        n = int(dur * SR); k = np.arange(n) / n
        f = f0 + (f1 - f0) * k ** 0.7 + 25 * np.sin(2 * np.pi * 28 * np.arange(n) / SR)
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.18 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        air = bp(white(n), 1500, 5000) * 0.22
        e = np.minimum(1, k / 0.12) * np.minimum(1, (1 - k) / 0.25)
        i = int(at * SR); out[i:i + n] += (tone + air) * e
    return out

def chime(notes, each, ring):
    """a small bell: one or more notes, each ringing out"""
    out = np.zeros(int((each * (len(notes) - 1) + ring) * SR))
    for j, f in enumerate(notes):
        n = int(ring * SR); k = np.arange(n) / SR
        tone = (np.sin(2 * np.pi * f * k) + 0.4 * np.sin(2 * np.pi * f * 2.01 * k) + 0.2 * np.sin(2 * np.pi * f * 3.02 * k)) * np.exp(-k / (ring * 0.28))
        tone[:60] *= np.linspace(0, 1, 60)
        i = int(j * each * SR); out[i:i + n] += tone
    return out

def thud(weight):
    n = int((0.16 + 0.1 * weight) * SR); k = np.arange(n); tt = k / SR
    body = np.sin(2 * np.pi * (95 - 40 * weight) * tt * (1 - 1.4 * tt)) * np.exp(-k / ((0.035 + 0.03 * weight) * SR))
    slap = lp(white(n), 900) * np.exp(-k / (0.012 * SR)) * 0.7
    grit = bp(white(n), 700, 2600) * np.exp(-((k - 0.05 * SR) / (0.03 * SR)) ** 2) * 0.18 * (0.5 + weight)
    return body + slap + grit


def main():
    os.makedirs(OUT, exist_ok=True)
    save('amb_city_day', city(9.0, False), 0.5)
    save('amb_city_night', city(9.0, True), 0.5)
    save('amb_rain', rain(7.0), 0.5)
    save('amb_room', room(7.0), 0.4)
    save('amb_wind', wind(9.0), 0.5)
    for i in range(4): save('step%d' % (i + 1), step(rng.uniform(0.6, 1.1)), 0.55)
    save('jump', whoosh(0.2, 350, 1500, 900), 0.4)
    save('dash', whoosh(0.3, 450, 2600, 500), 0.6)
    save('call', whistle(), 0.6)
    save('ring', chime([1318.5], 0.0, 0.35), 0.45); save('finish', chime([784.0, 987.8, 1174.7, 1568.0], 0.11, 0.7), 0.55)
    save('land1', thud(0.25), 0.7); save('land2', thud(0.4), 0.7); save('land_hard', thud(1.0), 0.9)
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.wav'): print('%-22s %6.1f KB' % (f, os.path.getsize(os.path.join(OUT, f)) / 1024))


if __name__ == '__main__':
    main()


# ---------------------------------------------------------------- a guitar, plucked softly (Noel in the park)
def pluck(freq, dur, soft):
    """a string: a short noise that runs round a loop and loses its edge (Karplus and Strong)"""
    n = int(SR * dur); p = SR / freq; m = int(p); fr = p - m
    buf = lp(rng.uniform(-1, 1, m + 1), 900 + 2600 * soft, 1); out = np.zeros(n); y = np.zeros(m + 2); y[:m + 1] = buf; i = 0; last = 0.0
    for k in range(n):
        a = y[i]; b = y[(i + 1) % (m + 1)]; v = 0.9965 * (0.5 * (a + b) * (1 - fr * 0.2) + last * fr * 0.2); last = a
        out[k] = a; y[i] = v; i = (i + 1) % (m + 1)
    return out * np.linspace(1, 0.2, n)


beat = 0.36; tune = np.zeros(int(SR * 14.5))
N = lambda s: 440.0 * 2 ** ((s - 69) / 12)
BARS = [(45, (57, 60, 64, 60, 72, 64)), (41, (57, 60, 65, 60, 69, 65)), (48, (55, 60, 64, 60, 67, 64)), (43, (55, 59, 62, 59, 71, 62)), (45, (57, 60, 64, 60, 69, 64)), (41, (57, 60, 65, 60, 67, 65))]
for b, (bass, up) in enumerate(BARS):
    place(tune, pluck(N(bass), 2.2, 0.15) * 0.9, b * 6 * beat)
    for k, s in enumerate(up):
        place(tune, pluck(N(s), 1.7, 0.3 + 0.2 * (k == 4)) * (0.75 if k == 4 else 0.5), (b * 6 + k) * beat + rng.uniform(0, 0.012))
place(tune, pluck(N(45), 1.5, 0.15) * 0.8 , 36 * beat); place(tune, pluck(N(60), 1.5, 0.3) * 0.5, 36 * beat + 0.06); place(tune, pluck(N(64), 1.5, 0.3) * 0.5, 36 * beat + 0.12)
room = np.zeros(len(tune))
for d, g in ((0.031, 0.25), (0.057, 0.18), (0.093, 0.12)):
    k = int(d * SR); room[k:] += tune[:-k] * g
save('guitar', (tune + lp(room, 2500)) * env(len(tune), 0.004, 1.0), 0.6)
