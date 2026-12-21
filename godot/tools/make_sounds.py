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

def thud(weight):
    n = int((0.16 + 0.1 * weight) * SR); k = np.arange(n); tt = k / SR
    body = np.sin(2 * np.pi * (95 - 40 * weight) * tt * (1 - 1.4 * tt)) * np.exp(-k / ((0.035 + 0.03 * weight) * SR))
    slap = lp(white(n), 900) * np.exp(-k / (0.012 * SR)) * 0.7
    grit = bp(white(n), 700, 2600) * np.exp(-((k - 0.05 * SR) / (0.03 * SR)) ** 2) * 0.18 * (0.5 + weight)
    return body + slap + grit


# ---------------------------------------------------------------- her voice: breath pushed through a throat
VOWEL = {  # the first four resonances of a woman's mouth for each vowel (Hz)
    'a': (850, 1220, 2810, 3900), 'uh': (760, 1400, 2780, 3900), 'u': (380, 950, 2670, 3800), 'o': (520, 920, 2800, 3800),
    'e': (610, 2330, 2990, 4000), 'er': (600, 1500, 2700, 3800), 'm': (300, 1000, 2300, 3400)}

def resonate(x, formants, wide=1.0):
    y = np.zeros(len(x))
    for f, bw, g in zip(formants, (90, 110, 170, 250), (1.0, 0.7, 0.35, 0.18)):
        b, a = signal.iirpeak(f, f / (bw * wide), fs=SR); y += g * signal.lfilter(b, a, x)
    return y

def voice(dur, f_from, f_to, vowel, breath=0.25, h=0.05, stop=False, vowel_to=None, bend=1.0):
    """a short sound of effort: an 'h' of air, then the voice on a vowel, its pitch sliding from f_from to f_to"""
    n = int(dur * SR); k = np.arange(n); p = (k / n) ** bend
    f0 = (f_from + (f_to - f_from) * p) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * k / SR) + 0.006 * lp(white(n), 30) * 8)
    phase = np.cumsum(f0) / SR
    pulses = (2 * (phase % 1.0) - 1)                                       # the cords: a saw wave, then dulled
    pulses = lp(np.diff(pulses, prepend=pulses[0]) * 6 + pulses * 0.6, 2400, 1); pulses = lp(pulses, 4200, 1)
    air = hp(white(n), 900, 1)
    voiced = env(n, 0.02, 0.02 if stop else 0.07)
    voiced[:int(h * SR)] *= np.linspace(0, 1, int(h * SR)) ** 3            # the voice comes in after the 'h'
    hiss = np.exp(-k / (max(h, 0.02) * SR * 1.2))                          # the 'h' itself
    src = pulses * voiced * (1 - 0.3 * breath) + air * (0.5 * hiss + breath * 0.22 * voiced * (0.6 + 0.4 * np.abs(pulses)))
    if vowel_to is None:
        out = resonate(src, VOWEL[vowel])
    else:                                                                  # the mouth moves from one vowel to another
        a, b = resonate(src, VOWEL[vowel]), resonate(src, VOWEL[vowel_to]); w = np.clip((k / n - 0.25) / 0.5, 0, 1); out = a * (1 - w) + b * w
    return hp(out, 120) * env(n, 0.006, 0.012 if stop else 0.05)

def breath_out(dur, vowel='er'):
    n = int(dur * SR); return resonate(hp(white(n), 500, 1), VOWEL[vowel], 2.5) * env(n, 0.03, dur * 0.6) ** 1.3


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
    save('land1', thud(0.25), 0.7); save('land2', thud(0.4), 0.7); save('land_hard', thud(1.0), 0.9)
    # jumping: "hup!", "hah!", "ha!" – landing softly: a little breath – landing hard: "oof", "ungh" – a dash: "ts-ha"
    save('voice_jump1', voice(0.2, 300, 395, 'uh', breath=0.25, h=0.045, stop=True), 0.6)
    save('voice_jump2', voice(0.26, 370, 290, 'a', breath=0.4, h=0.06), 0.6)
    save('voice_jump3', voice(0.17, 330, 420, 'a', breath=0.2, h=0.035, stop=True, bend=0.6), 0.6)
    save('voice_jump4', voice(0.22, 310, 360, 'e', breath=0.3, h=0.05, stop=True, vowel_to='a'), 0.55)
    save('voice_land1', breath_out(0.22), 0.3)
    save('voice_land2', np.concatenate([voice(0.13, 250, 215, 'm', breath=0.3, h=0.01), np.zeros(200)]), 0.35)
    save('voice_hard1', voice(0.34, 300, 195, 'u', breath=0.45, h=0.05, vowel_to='o', bend=0.7), 0.65)
    save('voice_hard2', voice(0.3, 270, 185, 'uh', breath=0.5, h=0.02, bend=0.8), 0.65)
    save('voice_dash1', voice(0.19, 340, 300, 'a', breath=0.55, h=0.07, stop=True), 0.5)
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.wav'): print('%-22s %6.1f KB' % (f, os.path.getsize(os.path.join(OUT, f)) / 1024))


if __name__ == '__main__':
    main()
