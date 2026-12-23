#!/usr/bin/env python3
"""The sounds of a fight (godot/sfx/hit_*.wav, warn_*.wav, breath.wav), made like the others from arithmetic only.
python3 godot/tools/make_fight_sounds.py"""
import os, wave
import numpy as np
from scipy import signal

SR = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sfx')
rng = np.random.default_rng(40)


def white(n): return rng.standard_normal(n)
def band(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def low(x, f): return signal.sosfilt(signal.butter(2, f, 'low', fs=SR, output='sos'), x)
def save(name, x, peak):
    x = x * (peak / (np.abs(x).max() + 1e-9)); n = min(len(x), 60); x[-n:] *= np.linspace(1, 0, n)
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype('<i2').tobytes())


def blow(weight, slap):
    """a fist or a foot on cloth: a low knock, a slap over it"""
    n = int((0.16 + 0.12 * weight) * SR); t = np.arange(n) / SR
    knock = np.sin(2 * np.pi * (135 - 60 * weight) * t * (1 - 1.6 * t)) * np.exp(-t / (0.030 + 0.03 * weight))
    skin = band(white(n), 700, 3400) * np.exp(-t / 0.011) * slap
    return knock + skin + low(white(n), 420) * np.exp(-t / 0.022) * 0.7

def air(dur, lo, top, end):
    n = int(dur * SR); w = white(n); x = np.zeros(n); b = 384
    for i in range(0, n - b, b // 2):
        p = i / n; c = lo + (top - lo) * p * 2 if p < 0.5 else top + (end - top) * (p - 0.5) * 2
        x[i:i + b] += band(w[i:i + b], c * 0.6, c * 1.6) * np.hanning(b)
    return x * np.sin(np.pi * np.arange(n) / n) ** 1.5

def metal():
    """a blow turned aside: short, bright, ringing a little"""
    n = int(0.34 * SR); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in ((1870, 1, .07), (2790, .7, .055), (4130, .5, .035), (5480, .3, .02)))
    return x + band(white(n), 2500, 8000) * np.exp(-t / 0.006) * 1.2

def bell_up():
    """white: high, two quick notes upward"""
    n = int(0.26 * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for at, f in ((0, 1760), (0.055, 2637)):
        k = t - at; x += np.where(k >= 0, np.sin(2 * np.pi * f * k) * np.exp(-np.maximum(k, 0) / 0.05) * np.minimum(1, np.maximum(k, 0) / 0.003), 0)
    return x

def growl():
    """red: low, rough, sliding down"""
    n = int(0.42 * SR); t = np.arange(n) / SR; f = 172 - 120 * t; ph = 2 * np.pi * np.cumsum(f) / SR
    x = low(np.sign(np.sin(ph)) + 0.7 * np.sign(np.sin(ph * 1.498)), 1100)
    return x * np.minimum(1, t / 0.012) * np.exp(-t / 0.16)

def breath():
    n = int(0.95 * SR); t = np.arange(n) / SR
    a = np.exp(-((t - 0.2) / 0.11) ** 2); b = np.exp(-((t - 0.62) / 0.14) ** 2)
    return band(white(n), 900, 3200) * a * 0.6 + band(white(n), 450, 1900) * b

def fall():
    n = int(0.6 * SR); x = np.zeros(n)
    for at, w, g in ((0.0, 1.0, 1.0), (0.13, 0.7, 0.6), (0.27, 0.3, 0.25)):
        b = blow(w, 0.25) * g; i = int(at * SR); x[i:i + len(b)] += b
    return x


save('hit_punch1', blow(0.25, 0.9), 0.75); save('hit_punch2', blow(0.35, 0.7), 0.75); save('hit_punch3', blow(0.15, 1.1), 0.75)
save('hit_kick', blow(1.0, 0.8), 0.9)
save('hit_block', blow(0.1, 0.12), 0.6)
save('hit_parry', metal(), 0.6)
save('hit_swing', air(0.16, 500, 1900, 800), 0.4)
save('hit_dodge', air(0.26, 350, 1300, 420), 0.45)
save('hit_fall', fall(), 0.85)
save('warn_white', bell_up(), 0.5)
save('warn_red', growl(), 0.6)
save('breath', breath(), 0.3)
