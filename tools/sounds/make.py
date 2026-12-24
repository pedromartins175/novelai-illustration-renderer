#!/usr/bin/env python3
"""The sounds of the game: cut, mixed and levelled.

  python3 tools/sounds/make.py <folder with the unpacked sources> [<folder for the ones that must not be published>] [name …]

godot/sfx/*.ogg   made from recordings in the public domain (CC0) and from arithmetic: these are published with the game
second folder     the same names again, better, from the Sonniss GDC 2026 bundle: its licence does not let the sounds be handed on as
                  sounds, so they only ever lie in the user's own "sounds" folder, where they replace the built-in ones of that name
Sources (CC0): Kenney "Impact Sounds" and "RPG Audio"; from OpenGameArt: Fantozzi's Footsteps, Different steps ([kdd]), Metal footsteps on
concrete (Thimras), 37 hits/punches (Independent.nu), Swishes, wet towels, doors and 15 male strain sounds (qubodup), 100 CC0 metal and
wood SFX and 40 CC0 water SFX (rubberduck), Female RPG Voice Starter Pack (Cici Fyre), Female Hurt Grunts & Groans (AuraVoice), grunts of
male death and pain (thebardofblasphemy).
Nobody has heard them here: levels, lengths and spectra are measured, the ear is the user's (Sound test in the menu)."""
import glob, os, subprocess, sys
import numpy as np
from scipy import signal

SR = 44100
SRC = sys.argv[1]
OWN = sys.argv[2] if len(sys.argv) > 2 else ''
ONLY = sys.argv[3:]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'godot', 'sfx')
K, R = 'kenney_impact-sounds/Audio/', 'kenney_rpg-audio/Audio/'
rng = np.random.default_rng(41)
_c = {}


# ---- tools ----
def L(f, a=0.0, b=None):
    if f not in _c:
        g = glob.glob(os.path.join(SRC, glob.escape(f) if '*' not in f else f)) or glob.glob(os.path.join(SRC, '**', f), recursive=True)
        if not g: raise FileNotFoundError(f)
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', g[0], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True)
        _c[f] = np.frombuffer(r.stdout, np.float32).astype(np.float64)
    x = _c[f]
    return x[int(a * SR):int(b * SR) if b else None].copy()


def T(s): return np.arange(int(s * SR)) / SR
def white(s): return rng.standard_normal(int(s * SR))
def filt(x, kind, f, o=2):
    return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), x)
def lo(x, f, o=2): return filt(x, 'low', f, o)
def hi(x, f, o=2): return filt(x, 'high', f, o)
def bp(x, a, b, o=2): return filt(x, 'band', [a, b], o)
def pitch(x, k): # (faster and higher, or slower and lower)
    n = int(len(x) / k)
    return np.interp(np.arange(n) * k, np.arange(len(x)), x)
def loudest(x, w=0.05):
    n = max(1, int(w * SR))
    if len(x) < n: return float(np.sqrt((x ** 2).mean()) + 1e-12)
    c = np.cumsum(np.concatenate([[0], x ** 2]))
    return float(np.sqrt((c[n:] - c[:-n]).max() / n) + 1e-12)
def lvl(x, db, w=0.05): return x * (10 ** (db / 20) / loudest(x, w))
def limit(x, top=0.89): # (soft over the knee)
    k = 0.6 * top
    y = np.abs(x)
    return np.where(y > k, np.sign(x) * (k + (top - k) * np.tanh((y - k) / (top - k))), x)
def cut(x, pre=0.004, floor=-46, tail=0.03): # from its beginning to where it has died away
    n = int(.004 * SR); m = len(x) // n
    if m < 2: return x
    e = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-14)
    on = np.where(e > e.max() * 10 ** (floor / 20))[0]
    first = np.where(e > e.max() * 0.1)[0][0]
    a = max(0, max(on[0], first - 6) * n - int(pre * SR)); b = min(len(x), (on[-1] + 1) * n + int(tail * SR))
    return fade(x[a:b], .002, min(tail, .03))
def fade(x, a=.005, b=.03):
    x = x.copy(); i, j = min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(b * SR))
    if i: x[:i] *= np.linspace(0, 1, i)
    if j: x[-j:] *= np.linspace(1, 0, j) ** 1.5
    return x
def mix(*xs): # (sound, dB[, seconds later])
    n = max(len(q[0]) + int((q[2] if len(q) > 2 else 0) * SR) for q in xs); y = np.zeros(n)
    for q in xs:
        o = int((q[2] if len(q) > 2 else 0) * SR); y[o:o + len(q[0])] += q[0] * 10 ** (q[1] / 20)
    return y
def dec(s, t, a=.001): x = T(s); return np.minimum(1, x / a) * np.exp(-x / t)
def tone(f, s, t, a=.001): return np.sin(2 * np.pi * f * T(s)) * dec(s, t, a)
def loop(x, s=None, x_s=1.2): # an end that runs into its beginning
    n = int(x_s * SR)
    if s: x = x[:int(s * SR) + n]
    y = x[:-n].copy(); r = np.linspace(0, 1, n)
    y[:n] = y[:n] * np.sqrt(r) + x[-n:] * np.sqrt(1 - r)
    return y
def calm(x, s): # the stretch of so many seconds with the fewest surprises
    n = int(.25 * SR); m = len(x) // n; e = 20 * np.log10(np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1)) + 1e-6); w = int(s / .25)
    if m <= w: return x
    best = min(range(0, m - w, 4), key=lambda i: np.percentile(e[i:i + w], 98) - np.median(e[i:i + w]) + abs(np.median(e[i:i + w]) - np.median(e)) * .5)
    return x[best * n:(best + w) * n]
def even(x, w=2.0, much=.7): # (a crowd that swells and falls: less so)
    n = int(w * SR); e = np.sqrt(signal.fftconvolve(x ** 2, np.hanning(n) / np.hanning(n).sum(), 'same').clip(1e-12)); return x * (np.median(e) / e) ** much


made = {}
def save(name, x, db, own=False, w=0.05):
    base = name.rstrip('0123456789')
    if ONLY and not any(base == o or name == o for o in ONLY): return
    d = OWN if own else OUT
    if not d: return
    os.makedirs(d, exist_ok=True)
    x = limit(lvl(np.nan_to_num(x), db, w))
    f = os.path.join(d, name + '.ogg')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libvorbis', '-q:a', '5' if own or len(x) < 3 * SR else '3', '-map_metadata', '-1', f],
                   input=x.astype(np.float32).tobytes(), check=True)
    made[('own/' if own else '') + name] = (len(x) / SR, 20 * np.log10(np.abs(x).max() + 1e-9), os.path.getsize(f))


def each(name, xs, db, own=False):
    for i, x in enumerate(xs): save(f'{name}{i + 1}', x, db, own)


# ---- her feet: a light trainer; by what she walks on ----
def steps():
    stone = [cut(L(f'Fantozzi-Stone{s}{n}.flac')) for n in (1, 2, 3) for s in 'LR']
    sand = [cut(L(f'Fantozzi-Sand{s}{n}.flac')) for n in (1, 2, 3) for s in 'LR']
    con = [cut(L(K + f'footstep_concrete_00{i}.ogg')) for i in range(5)]
    wood = [cut(L(K + f'footstep_wood_00{i}.ogg')) for i in range(5)]
    old = [cut(L(f'wood0{i}.ogg')) for i in (1, 2, 3)]
    soft = [cut(L(K + f'footstep_carpet_00{i}.ogg')) for i in range(5)]
    grass = [cut(L(K + f'footstep_grass_00{i}.ogg')) for i in range(5)]
    grav = [cut(L(R + f'footstep0{i}.ogg')) for i in range(10)]
    met = [cut(L(f'metal_steps_{i:02d}.wav')) for i in (2, 5, 8, 13, 17, 22)]
    tin = [cut(L(K + f'impactMetal_light_00{i}.ogg')) for i in range(5)]
    plate = [cut(L(K + f'impactPlate_light_00{i}.ogg')) for i in range(5)]
    n = lambda x, db: lvl(x, db)
    each('step_asphalt', [mix((lo(n(stone[i], -20), 3400), 0), (n(con[i % 5], -20), -3), (hi(n(sand[i], -20), 1500), -13)) for i in range(6)], -20)
    each('step_pave', [mix((lo(n(stone[(i + 2) % 6], -20), 4800), 0), (n(con[(i + 1) % 5], -20), -6)) for i in range(6)], -20)
    each('step_roof', [mix((n(con[i % 5], -20), 0), (lo(n(stone[(i + 3) % 6], -20), 2000), -4), (n(sand[i], -20), -10)) for i in range(6)], -20)
    each('step_kawara', [mix((pitch(n(stone[i], -20), 1.18), 0), (hi(n(plate[i % 5], -20), 900), -15, .012), (n(old[i % 3], -20), -7)) for i in range(6)], -20)
    each('step_metal', [mix((n(met[i], -20), 0), (n(con[i % 5], -20), -6), (bp(pitch(n(tin[i % 5], -20), .72), 300, 4200), -11)) for i in range(6)], -20)
    each('step_wood', [mix((n(wood[i % 5], -20), 0), (n(old[i % 3], -20), -5), (lo(n(stone[i], -20), 2600), -9)) for i in range(6)], -20)
    each('step_tile', [mix((hi(n(stone[(i + 1) % 6], -20), 260), 0), (n(con[(i + 2) % 5], -20), -7)) for i in range(6)], -20)
    each('step_soft', [mix((n(soft[i % 5], -20), 0), (lo(n(stone[i], -20), 700), -8)) for i in range(6)], -22)
    each('step_earth', [mix((n(grav[i], -20), 0), (n(grass[i % 5], -20), -7), (n(sand[i], -20), -6)) for i in range(6)], -20)
    each('splash', [hi(cut(L(f)), 500) for f in ('splash_06.ogg', 'splash_12.ogg', 'splash_14.ogg', 'splash_15.ogg', 'splash_03.ogg')], -24)
    tow = [cut(L(f'wet_towel_on_floor-{i:02d}.flac')) for i in (3, 5, 8, 9)]
    clo = [cut(L(R + f'cloth{i}.ogg')) for i in (1, 2, 3, 4)]
    each('land', [mix((n(con[i], -20), 0), (lo(n(tow[i], -20), 900), 1), (n(stone[i], -20), -5), (n(clo[i], -20), -10)) for i in range(4)], -17)
    each('land_hard', [mix((pitch(n(tow[i], -20), .8), 2), (pitch(n(con[i], -20), .7), 0), (n(stone[i + 1], -20), -3, .015), (tone(62, .28, .06), -14)) for i in range(3)], -14)
    each('jump', [mix((n(clo[i], -20), 0), (lo(n(sand[i], -20), 2500), -5)) for i in range(4)], -25)
    each('grab', [mix((cut(L(K + f'impactSoft_medium_00{i}.ogg')), 0), (n(clo[i], -20), -5, .02)) for i in range(4)], -21)
    each('climb', [n(clo[i], -20) for i in (3, 0, 1)], -26)
    air = [cut(L(f'swosh-{i}.flac')) for i in ('13', '26', '39')]
    each('dash', [mix((n(air[i], -20), 0), (n(clo[i], -20), -5)) for i in range(3)], -21)
    s = np.concatenate([fade(sand[i % 6], .03, .06) for i in range(6)]); g = lo(white(.75), 2600) * np.hanning(int(.75 * SR)) ** .5
    save('slide', mix((lvl(g, -22), 0), (lvl(fade(s[:int(.7 * SR)], .05, .2), -20), -2), (n(clo[0], -20), -6)), -21)


# ---- a fight: the air, the blow, the body; louder than life ----
def fight():
    H = lambda i: cut(L(f'hit{i:02d}.mp3.flac'), floor=-38)
    PH = [cut(L(K + f'impactPunch_heavy_00{i}.ogg')) for i in range(5)]; PM = [cut(L(K + f'impactPunch_medium_00{i}.ogg')) for i in range(5)]
    SH = [cut(L(K + f'impactSoft_heavy_00{i}.ogg')) for i in range(5)]; SM = [cut(L(K + f'impactSoft_medium_00{i}.ogg')) for i in range(5)]
    TW = [cut(L(f'wet_towel_on_floor-{i:02d}.flac')) for i in range(1, 13)]
    CL = [cut(L(R + f'cloth{i}.ogg')) for i in (1, 2, 3, 4)]
    n = lambda x, db=-20: lvl(x, db)
    p = [mix((n(H(a)), 0), (n(PM[i]), 0), (hi(n(H(b)), 1800), -6), (n(CL[i % 4]), -13, .03)) for i, (a, b) in enumerate([(12, 11), (13, 18), (14, 15), (17, 16), (23, 10)])]
    each('hit_punch', p, -13)
    k = [mix((n(H(a)), 0), (n(PH[i]), 2), (lo(n(TW[i]), 1600), -5), (tone(58 + 3 * i, .3, .07), -13), (n(CL[(i + 1) % 4]), -13, .04)) for i, (a) in enumerate([20, 24, 33, 35, 26])]
    each('hit_kick', k, -11)
    each('hit_block', [mix((lo(n(H(a)), 1500), 0), (n(SH[i]), 0), (n(CL[i]), -8, .01)) for i, a in enumerate([25, 28, 29, 32])], -17)
    ring = lambda f: mix((tone(f, .5, .09), 0), (tone(f * 2.76, .5, .045), -7), (tone(f * 5.4, .3, .02), -12))
    each('hit_parry', [mix((n(H(a)), -2), (hi(n(PM[i]), 700), 0), (cut(L(K + f'impactPlank_medium_00{i}.ogg')) * .5, -8), (ring(f), -23)) for i, (a, f) in enumerate([(18, 1240), (11, 1390), (15, 1160)])], -13)
    W = lambda i: cut(L(f'swosh-{i:02d}.flac'))
    each('hit_swing', [hi(n(W(i)), 90) + 0 for i in (11, 16, 17, 22, 25, 26)], -24)
    each('hit_swing_big', [pitch(n(W(i)), .84) for i in (13, 29, 33, 39)], -20)
    each('hit_dodge', [mix((n(W(a)), 0), (n(CL[i]), -3, .02)) for i, a in enumerate((7, 24, 18, 36))], -22)
    each('hit_fall', [mix((pitch(n(TW[a]), .78), 2), (pitch(n(SH[i]), .8), 0), (n(TW[a + 1]), -7, .17), (n(CL[i]), -7, .06), (tone(52, .4, .08), -12)) for i, a in enumerate((0, 5, 8))], -13)
    drop = np.sin(2 * np.pi * np.cumsum(95 * np.exp(-T(1.1) / .38) + 27) / SR) * dec(1.1, .34, .004)
    each('hit_ko', [mix((k[a], 0), (p[b], -5), (drop, -9), (lo(white(.5), 300) * dec(.5, .12), -26)) for a, b in ((3, 1), (1, 4))], -9)
    # the warnings: quite unlike each other and unlike everything else. White: glass, high, one clean stroke. Red: low, two tones that rub, swelling
    w = sum(np.sin(2 * np.pi * f * T(.55)) * dec(.55, t, .002) * a for f, t, a in ((1568, .16, 1), (2352, .12, .55), (3920, .07, .3), (6272, .035, .16)))
    save('warn_white', mix((w, 0), (hi(white(.05), 5000) * dec(.05, .008), -20)), -19)
    t = T(.62); r = sum(signal.sawtooth(2 * np.pi * f * t) for f in (92.5, 98.0, 185.6)); e = np.minimum(1, (t / .10)) * np.exp(-np.maximum(0, t - .2) / .16)
    save('warn_red', mix((lo(r, 900) * e, 0), (np.sin(2 * np.pi * 49 * t) * e, 6), (bp(r, 1200, 2600) * e, -12)), -14)
    pat = lambda f0, a: bp(white(.42), 500, 2300) * np.hanning(int(.42 * SR)) ** a
    each('breath', [mix((pat(0, 1.2), 0), (pat(0, 2.0) * .6, -4, .48)) for _ in range(2)], -31)


# ---- voices: no words ----
def voices():
    d = 'RPG_Voice_Starter_Pack/RPG Voice Starter Pack/'
    for v in (1, 2, 3):
        for a, b, db in (('attack', 'attack', -19), ('hurt', 'damaged', -19), ('jump', 'jump', -22)):
            each(f'her{v}_{a}', [hi(cut(L(f'{d}Type {v}/{b}{i}.wav'), floor=-36), 90) for i in (1, 2, 3)], db)
    g = 'female_hurt_grunts_groans_1.ogg'; ev = [(.48, 1.1), (2.09, 2.68), (3.71, 4.1), (4.96, 6.08), (7.33, 8.07), (9.38, 10.27), (11.68, 12.53)]
    q = [hi(cut(L(g, a, b), floor=-32), 90) for a, b in ev]
    each('her4_hurt', [q[0], q[1], q[4], q[5]], -20); each('her4_attack', [pitch(q[2], 1.05), pitch(q[1], 1.08)], -20); each('her4_jump', [pitch(q[2], 1.1)], -23)
    S = lambda i: hi(cut(L(f'slightscream-{i:02d}.flac'), floor=-34), 80)
    each('man_effort', [S(i) for i in (1, 2, 3, 8, 11, 12)], -19)
    each('man_hurt', [S(i) for i in (4, 5, 6, 7, 9, 13)], -18)
    f = 'death pain grunts.wav'
    each('man_out', [hi(cut(L(f, a, b), floor=-30), 80) for a, b in ((.5, 1.8), (10.3, 11.95), (27.58, 28.45), (31.53, 32.5))], -18)


# ---- things one does and touches ----
def things():
    n = lambda x, db=-20: lvl(x, db)
    c = lambda f, **k: cut(L(f), **k)
    each('door', [mix((n(c(R + 'doorOpen_1.ogg')), 0), (n(c(R + 'doorClose_4.ogg')), -1, .75)), mix((n(c(R + 'doorOpen_2.ogg')), 0), (n(c(R + 'doorClose_2.ogg')), -2, .8))], -21)
    roll = bp(white(.62), 180, 1500) * np.hanning(int(.62 * SR)) ** .6 * (1 + .3 * np.sin(2 * np.pi * 23 * T(.62)))
    each('door_slide', [mix((n(roll), -3), (n(c(f'qubodup-DoorClose{i}.flac')), 0, .52)) for i in ('01', '07')], -21)
    motor = mix((lo(signal.sawtooth(2 * np.pi * 74 * T(.9)), 420) * np.hanning(int(.9 * SR)) ** .4, 0), (bp(white(.9), 500, 3000) * np.hanning(int(.9 * SR)), -8))
    save('door_auto', mix((n(motor), 0), (n(c(K + 'impactSoft_medium_001.ogg')), -5, .8)), -25)
    bell = lambda f: sum(np.sin(2 * np.pi * f * h * T(1.0)) * dec(1.0, t, .003) * a for h, t, a in ((1, .3, 1), (2, .16, .35), (3.01, .09, .18)))
    save('chime', mix(*[(bell(f), 0, i * .19) for i, f in enumerate((659.3, 523.3, 587.3, 784.0, 659.3, 880.0))]), -25)
    save('shop_bell', mix(*[(sum(np.sin(2 * np.pi * f * T(.9)) * dec(.9, t) * a for f, t, a in ((2093, .2, 1), (3345, .14, .5), (5210, .07, .3))), d, i * .13) for i, d in enumerate((0, -5, -9, -14))]), -27)
    each('register', [mix((n(c('metal_spring_01.ogg')), -9), (bell(1760), -7, .05), (bell(2217), -9, .13), (n(c(R + f'handleCoins{q}.ogg')), 0, .16), (n(c('wood_close_01.ogg')), -4, .8)) for q in ('', '2')], -22)
    each('coin', [mix((n(c(K + f'impactTin_medium_00{i}.ogg')), -4), (tone(3150 + 260 * i, .3, .06), -18), (n(c(K + f'impactMetal_light_00{i}.ogg')), -6, .16)) for i in range(3)], -25)
    beep = lambda f, s: np.sin(2 * np.pi * f * T(s)) * np.minimum(1, np.minimum(T(s), s - T(s)) / .004)
    save('scan', beep(1975, .09), -27); save('done', mix((bell(1046.5), 0), (bell(1568), -2, .11)), -26)
    save('machine_on', mix((n(c('metal_close_01.ogg')), 0), (beep(1318, .07), -21, .42), (beep(1760, .1), -21, .54), (n(lo(signal.sawtooth(2 * np.pi * np.cumsum(np.linspace(25, 60, int(1.1 * SR))) / SR), 300) * np.hanning(int(1.1 * SR)) ** .7), -6, .6)), -21)
    save('machine_open', mix((n(c('lock_open_01.ogg')), 0), (n(c('metal_open_01.ogg')), -4, .22)), -22)
    each('cloth', [n(c(R + f)) for f in ('cloth1.ogg', 'cloth2.ogg', 'cloth3.ogg', 'cloth4.ogg', 'clothBelt.ogg')], -24)
    each('put', [mix((n(c(K + f'impactWood_light_00{i}.ogg')), 0), (n(c(K + f'impactSoft_medium_00{i}.ogg')), -2)) for i in range(4)], -23)
    each('basket', [mix((n(c(R + f'cloth{i + 1}.ogg')), 0), (n(c(K + f'impactGeneric_light_00{i}.ogg')), -5, .05), (n(c(f'wood_squeak_0{i % 2 + 1}.ogg')), -13, .1)) for i in range(3)], -23)
    each('dish', [mix((n(c(K + f'impactPlate_light_00{i}.ogg')), 0), (n(c(K + f'impactWood_light_00{i}.ogg')), -5)) for i in range(4)], -25)
    each('glass', [n(c(K + f'impactGlass_light_00{i}.ogg')) for i in range(4)], -26)
    each('paper', [n(c(R + f'bookFlip{i}.ogg')) for i in (1, 2, 3)], -26)
    each('sit', [mix((n(c(R + f'cloth{i + 1}.ogg')), 0), (n(c(R + f'creak{i + 1}.ogg')), -9, .12), (lo(n(c(K + f'impactSoft_heavy_00{i}.ogg')), 500), -5, .1)) for i in range(3)], -25)
    w2 = L('loop_water_02.ogg'); pour = fade(w2[:int(1.7 * SR)], .15, .4); rise = np.concatenate([bp(pour[i:i + 2205], 300 + i / len(pour) * 900, 1500 + i / len(pour) * 3000) for i in range(0, len(pour) - 2205, 2205)])
    save('pour', mix((n(fade(rise, .05, .3)), 0), (n(c(K + 'impactGlass_light_002.ogg')), -8, 1.6)), -26)
    save('fridge_open', mix((n(c('qubodup-DoorOpen07.flac')), 0), (lo(white(.35), 900) * np.hanning(int(.35 * SR)), -27, .02), (n(c(K + 'impactGlass_light_001.ogg')), -7, .6), (n(c('qubodup-DoorClose08.flac')), 0, 1.1)), -24)
    each('chop', [mix(*[(n(c(R + 'chop.ogg')), -i % 2 * 2, i * .16) for i in range(5)]), mix((n(c(R + 'metalPot1.ogg')), 0), (n(c(R + 'chop.ogg')), -3, .5), (n(c(R + 'chop.ogg')), -4, .68))], -24)
    save('bath', mix((n(c('splash_11.ogg')), 0), (n(c('splash_07.ogg')), -5, .5), (fade(L('loop_water_01.ogg', 0, 2.2), .3, .8) * 1, -14, .3)), -23)
    save('shrine_bell', mix((n(c(K + 'impactWood_medium_002.ogg')), -5), (n(c(R + 'handleCoins2.ogg')), -4, .12), *[(sum(np.sin(2 * np.pi * f * T(1.4)) * dec(1.4, t) * a for f, t, a in ((740, .35, 1), (1190, .22, .6), (1975, .12, .4))), -17, .9 + i * .17) for i in range(4)]), -24)
    chip = lambda f, s: np.sign(np.sin(2 * np.pi * f * T(s))) * dec(s, s * .6, .002)
    save('game_start', lo(mix(*[(chip(f, .12), 0, i * .075) for i, f in enumerate((523, 659, 784, 1047, 1319, 1568))]), 5000), -28)
    save('light_switch', n(c(R + 'metalClick.ogg')), -28)


# ---- what goes on all the time ----
def hum(s, parts, wob=.03):
    t = T(s); return sum(np.sin(2 * np.pi * f * t + p) * a * (1 + wob * np.sin(2 * np.pi * w * t)) for f, a, p, w in [(f, a, rng.random() * 6, rng.random() * .6 + .1) for f, a in parts])
def chirps(s, f=4300, gap=.62):
    y = np.zeros(int(s * SR)); at = .1
    while at < s - .5:
        for i in range(3):
            q = np.sin(2 * np.pi * f * (1 + rng.normal(0, .004)) * T(.045)) * np.hanning(int(.045 * SR)); o = int((at + i * .062) * SR); y[o:o + len(q)] += q * (.6 + rng.random() * .4)
        at += gap * rng.uniform(.85, 1.3)
    return y
def chiptune(seed, s=16.0, bpm=150):
    r = np.random.default_rng(seed); st = 60 / bpm / 4; n = int(s / st); y = np.zeros(int(s * SR) + SR); sc = [0, 3, 5, 7, 10, 12, 15]; root = 220 * 2 ** (r.integers(0, 6) / 12)
    pat = r.integers(0, 7, 16); bass = [0, 0, -4, 3]
    for i in range(n):
        b = bass[(i // 16) % 4]
        if r.random() < .8:
            f = root * 2 * 2 ** ((sc[pat[(i + i // 32) % 16]] + b) / 12); q = np.sign(np.sin(2 * np.pi * f * T(st * .9)) - .3) * dec(st * .9, st * .5, .002); o = int(i * st * SR); y[o:o + len(q)] += q * .5
        if i % 2 == 0:
            f = root / 2 * 2 ** (b / 12); q = signal.sawtooth(2 * np.pi * f * T(st * 1.6), .5) * dec(st * 1.6, st, .002); o = int(i * st * SR); y[o:o + len(q)] += q * .8
        if i % 4 == 2:
            q = white(.05) * dec(.05, .012); o = int(i * st * SR); y[o:o + len(q)] += q * .35
    return y[:int(s * SR)]
def song(s=32.0): # (somebody sings next door: chords, a beat and a voice-like line, all of it through a wall)
    bpm = 104; bt = 60 / bpm; y = np.zeros(int(s * SR) + 2 * SR); ch = [(0, 4, 7, 11), (-3, 0, 4, 7), (5, 9, 12, 16), (7, 11, 14, 17)]; r = np.random.default_rng(7); line = [4, 7, 9, 7, 4, 2, 0, 2]
    for b in range(int(s / bt)):
        c = ch[(b // 4) % 4]; o = int(b * bt * SR)
        if b % 2 == 0:
            for k in c:
                q = signal.sawtooth(2 * np.pi * 196 * 2 ** (k / 12) * T(bt * 1.9), .5) * dec(bt * 1.9, .7, .02); y[o:o + len(q)] += q * .16
        q = np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-T(.2) / .02)) / SR) * dec(.2, .08); y[o:o + len(q)] += q * 1.1
        q = np.sin(2 * np.pi * 98 * 2 ** (c[0] / 12) * T(bt * .9)) * dec(bt * .9, .3, .01); y[o:o + len(q)] += q * .7
        k = line[(b + b // 8) % 8] + (0 if r.random() < .7 else 5); f = 392 * 2 ** (k / 12); t = T(bt * .95); q = signal.sawtooth(2 * np.pi * f * t + 5 * .02 * f / 5.5 * np.sin(2 * np.pi * 5.5 * t)) * np.minimum(1, np.minimum(t / .06, (bt * .95 - t) / .1)); y[o:o + len(q)] += bp(q, 500, 1700) * .5
    n = int(int(s / bt / 16) * 16 * bt * SR); return y[:n]


def ambient():
    n = lambda x, db=-20: lvl(x, db, .4)
    B = lambda name, x, db, s=None, own=False, x_s=1.2: save(name, loop(x, s, x_s), db, own, .4)
    pink = lambda s: signal.lfilter([.049922, -.095993, .050613, -.004409], [1, -2.494956, 2.017266, -.522189], white(s))
    slow = lambda s, a, b: a + (b - a) * (.5 + .5 * np.interp(T(s), np.linspace(0, s, int(s / 3) + 2), rng.uniform(-1, 1, int(s / 3) + 2)))
    cars = lambda s: sum(np.roll(lo(pink(s), 700) * np.exp(-((T(s) - s / 2) / 2.2) ** 2), int(o * SR)) for o in (-9, -2, 6, 11))
    B('amb_city_day', mix((n(lo(pink(28), 900)), 0), (n(cars(28)), -5), (n(hum(28, [(100, .3), (51, 1)])), -14)), -30)
    B('amb_city_night', mix((n(lo(pink(28), 420)), 0), (n(cars(28)), -9), (n(hum(28, [(50, 1), (100, .5), (150, .2)])), -12), (n(chirps(28, 4100, .9)), -22)), -33)
    r = np.tile(loop(L('loop_rain.ogg'), None, .8), 4); w1 = np.tile(loop(L('loop_water_03.ogg'), None, .4), 8)
    B('amb_rain', mix((n(r[:24 * SR]), 0), (n(hi(white(24), 2500) * slow(24, .8, 1.2)), -9), (n(w1[:24 * SR]), -14)), -27)
    B('amb_rain_in', mix((n(lo(r[:24 * SR], 900)), 0), (n(lo(pink(24), 350)), -4)), -30)
    B('amb_wind', bp(pink(24), 120, 700) * slow(24, .25, 1.5) + .25 * bp(white(24), 600, 1100) * slow(24, 0, .3), -29)
    B('amb_crickets', mix((chirps(20, 4300, .62), 0), (chirps(20, 3650, .85), -7), (chirps(20, 4900, .5), -12)), -32)
    B('amb_park_day', mix(*[(np.sin(2 * np.pi * np.cumsum(f0 + d * np.sin(2 * np.pi * v * T(.16)))/SR) * np.hanning(int(.16 * SR)), rng.uniform(-14, 0), a) for a in np.sort(rng.uniform(.2, 18.5, 26)) for f0, d, v in [(rng.uniform(2800, 5200), rng.uniform(200, 900), rng.uniform(8, 26))]] + [(np.zeros(20 * SR), 0)]), -36)
    # rooms
    fr = lambda s: hum(s, [(50, 1), (100, .8), (150, .25), (200, .3), (300, .1), (400, .06)]) + .25 * lo(pink(s), 300) * 8
    B('src_fridge', fr(20), -30)
    B('room_quiet', mix((n(lo(pink(20), 260)), 0), (n(hum(20, [(100, 1), (200, .2)])), -12)), -40)
    B('room_shop', mix((n(lo(pink(20), 500)), 0), (n(hum(20, [(100, 1), (120, .4), (200, .3)])), -4)), -36)
    dr = np.zeros(20 * SR)
    for i in range(int(20 / .92)):
        q = lo(cut(L(R + f'cloth{i % 4 + 1}.ogg')), 700); o = int(i * .92 * SR); dr[o:o + len(q)] += q[:len(dr) - o] * rng.uniform(.7, 1)
    B('src_dryer', mix((n(hum(20, [(48, 1), (96, .5), (144, .25), (192, .12)]) + 3 * lo(pink(20), 500)), 0), (n(dr), -5)), -30)
    sl = np.tile(loop(L('loop_water_01.ogg'), None, .4), 8)[:20 * SR]; tu = .35 + .65 * np.abs(np.sin(2 * np.pi * .28 * T(20)))
    B('src_washer', mix((n(lo(sl, 1300) * tu), 0), (n(hum(20, [(33, .8), (66, 1), (99, .4), (132, .2)]) * tu), -2), (n(dr), -10)), -30)
    bu = np.tile(loop(L('loop_bubbles_02.ogg'), None, .6), 4)
    B('src_boil', mix((n(lo(bu[:20 * SR], 2200)), 0), (n(bp(white(20), 900, 4000) * slow(20, .5, 1)), -13)), -32)
    cr = np.zeros(20 * SR); at = rng.integers(0, 19 * SR, 900); cr[at] = rng.exponential(1, 900)
    B('src_fry', mix((n(hi(r[:20 * SR], 2200) * slow(20, .5, 1.2)), 0), (n(bp(cr, 1500, 7000)), -3)), -33)
    B('src_water', np.tile(loop(L('loop_water_02.ogg'), None, .8), 4)[:22 * SR], -28)
    dp = np.zeros(20 * SR)
    for i in range(14):
        q = cut(L(('splash_09.ogg', 'splash_10.ogg', 'bubble_02.ogg')[i % 3])); o = int(rng.uniform(0, 19) * SR); dp[o:o + len(q)] += q * rng.uniform(.3, 1)
    save('src_drip', loop(np.concatenate([dp, np.zeros(SR)]), None, .5), -30, w=.05)
    ck = np.zeros(8 * SR)
    for i in range(8):
        q = mix((bp(white(.02), 1800, 5200) * dec(.02, .004), 0), (tone(2300 if i % 2 else 1950, .05, .008), -10)); o = i * SR; ck[o:o + len(q)] += q
    save('src_clock', ck, -36)
    B('src_radio', mix((n(bp(pink(20) + .1 * white(20), 400, 2800) * slow(20, .5, 1.1)), 0), (n(hum(20, [(100, 1), (1000, .05)])), -14)), -38)
    t = T(16); nb = np.sign(np.sin(2 * np.pi * 100 * t)) * .5 + signal.sawtooth(2 * np.pi * 100 * t); B('src_neon', bp(nb, 180, 3800) * slow(16, .7, 1) , -38)
    for i, sd in enumerate((3, 11, 23)): save(f'src_arcade{i + 1}', lo(chiptune(sd, 16, (150, 132, 168)[i]), 4200), -32, w=.4)
    ko = song(); save('src_song', lo(lo(ko, 420), 900), -30, w=.4)
    mb = lambda s, k: sum(np.roll(bp(pink(s), f, f * 1.7) * np.interp(T(s), np.linspace(0, s, int(s * 5)), rng.random(int(s * 5)) ** 2), 0) for f in rng.uniform(180, 700, k))
    B('room_people', mix((n(lo(mb(28, 14), 1300)), 0), (n(lo(pink(28), 400)), -8)), -36)
    B('room_ramen', mix((n(lo(mb(26, 7), 1200)), 0), (n(lo(pink(26), 500)), -5)), -38)
    far = mb(26, 6); far = signal.fftconvolve(far, white(1.6) * np.exp(-T(1.6) / .45))[:len(far)] # (voices in a big tiled room)
    B('room_bath', mix((n(lo(far, 900)), 0), (n(lo(pink(26), 300)), -5)), -37)
    # far off, now and then
    s = 14; tr = mix((n(lo(pink(s), 260) * np.exp(-((T(s) - 6.5) / 3.0) ** 2)), 0), (n(sum(np.pad(mix((lo(white(.09), 700) * dec(.09, .03), 0), (lo(white(.09), 700) * dec(.09, .03), -2, .13)), (int(q * SR), int(s * SR) - int(q * SR) - int(.22 * SR) - 2))[:int(s * SR) - 4] for q in np.arange(3, 10.6, .78))), -9))
    save('train', fade(tr, 1.5, 3), -30, w=.4)
    th = lambda s: fade(lo(pink(s), 160) * np.exp(-T(s) / (s * .3)) * (1 + .8 * np.interp(T(s), np.linspace(0, s, 40), rng.random(40))), .03, 1.2)
    each('thunder', [mix((n(th(6)), 0), (n(lo(white(.5), 1400) * dec(.5, .09)), -9)), th(8)], -20)


# ---- the better ones, for the user's own folder only ----
def own():
    if not OWN: return
    s = 'son/'; n = lambda x, db=-20: lvl(x, db, .4); B = lambda name, x, db, sec=None, x_s=2.0: save(name, loop(x, sec, x_s), db, True, .4)
    F = lambda a: s + a + '*'
    B('amb_city_day', hi(even(calm(L(F('AMBTown_City Courtyard')), 44)), 60), -30)
    B('amb_city_night', hi(even(calm(lo(L(F('AMBUrbn_City Nightlife')), 2600), 44)), 60), -32)
    B('amb_rain', even(calm(L(F('RAINConc_Rain Medium')), 38)), -27)
    B('amb_rain_in', lo(L(F('RAINInt_Heavy Rain'))[:28 * SR], 2400), -30)
    B('amb_wind', even(calm(L(F('WINDInt_ChimneyWind05')), 40), 3, .4), -29)
    B('amb_crickets', hi(L(F('AMBSubn_Ambience, Forest'))[SR:46 * SR], 1800, 4), -32)
    B('src_fridge', L(F('MACHAppl_Rhythmic'))[SR:38 * SR], -30)
    f = calm(L(F('MACHAppl_Deep')), 34); B('room_shop', mix((n(f), 0), (n(lo(signal.lfilter([1], [1, -.97], white(len(f) / SR)), 500)), -9)), -36)
    B('src_neon', bp(L(F('AMBSubn_Electricity'))[4 * SR:26 * SR], 150, 4200), -39)
    B('room_people', lo(even(calm(L(F('CRWDWalla_Pub Walla, Crowd')), 50)), 1500), -36, None, 3.0)
    B('room_ramen', lo(even(calm(L(F('CRWDWalla_Pub Walla Atmos')), 44)), 1700), -38, None, 3.0)
    B('room_bath', lo(even(calm(L(F('SBspa_Water Polo Masc')), 40)), 1100), -37, None, 3.0)
    ck = L(F('CLOCKTick_Crooked')); save('src_clock', ck[int(1.95 * SR):int(17.95 * SR)], -36, True)
    B('src_radio', bp(even(L(F('COMStatic'))[SR:21 * SR], 1, .8), 300, 3000), -39)
    z = L(F('42 Campfire'), .3, 5.0); z = even(z, .5, .9); B('src_fry', hi(np.concatenate([loop(z, None, .8)] * 5), 700), -33, None, .8)
    t = L(F('TRNElec_Electric Train')); save('train', fade(lo(t[int(2 * SR):int(40 * SR)], 900), 6, 9), -30, True, .4)
    th = L(F('THUN_Interior')); st = L(F('STORM_Texas')); each('thunder', [fade(th[int(.5 * SR):int(15 * SR)], .02, 3), fade(st[int(2.9 * SR):int(12 * SR)], .02, 3)], -20, True)
    wh = L(F('WHSTHmn')); each('call', [hi(cut(wh[int(.75 * SR):], floor=-34), 300), hi(cut(wh, floor=-34), 300)], -17, True)
    pu = L(F('FGHTImpt_4 x')); four = [cut(pu[int(a * SR):int(b * SR)], floor=-36) for a, b in ((.17, .6), (1.14, 1.6), (2.18, 2.6), (3.18, 3.7))]; an = cut(L(F('FGHTImpt_Combat')), floor=-30)
    H = lambda i: lvl(cut(L(f'hit{i:02d}.mp3.flac'), floor=-38), -20); PH = [lvl(cut(L(K + f'impactPunch_heavy_00{i}.ogg')), -20) for i in range(5)]; q = lambda x: lvl(x, -20)
    kick = [mix((q(four[i % 4]), 1), (H(a), -1), (PH[i], -3)) for i, a in enumerate((20, 24, 33, 35, 26))]; each('hit_kick', kick, -11, True)
    bd = L(F('DSGNBass_Bass Drop')); each('hit_ko', [mix((kick[a], 0), (q(an), -7), (fade(lvl(bd[int(.12 * SR):], -20, .2), .005, .4), -2, .03)) for a in (3, 1)], -9, True)
    br = L(F('VOXFem_Anime, Adult Warrior Breaths')); each('breath', [cut(br, floor=-34)], -31, True)
    c = L(F('FOLYClth_ClothMovement24')); c2 = L(F('FOLYClth_ClothMovement29')); each('cloth', [cut(c[:int(1.0 * SR)]), cut(c[int(1.35 * SR):]), cut(c2)], -24, True)
    b = L(F('FOLYMisc_WashingBasket_Pats&Movement12')); b2 = L(F('FOLYMisc_WashingBasket_Pats&Movement43')); each('basket', [cut(b[int(1.75 * SR):int(2.6 * SR)]), cut(b[int(3.0 * SR):int(3.9 * SR)]), cut(b2)], -23, True)


for f in (steps, fight, voices, things, ambient, own): f()
if not ONLY:
    print(f"{len([k for k in made if not k.startswith('own/')])} published, {sum(v[2] for k, v in made.items() if not k.startswith('own/')) // 1024} KB; {len([k for k in made if k.startswith('own/')])} for his folder, {sum(v[2] for k, v in made.items() if k.startswith('own/')) // 1024} KB")
