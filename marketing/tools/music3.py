# Original hype beat for the Rings ad. 140 BPM, half-time trap feel, A minor.
import numpy as np, json, wave, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; rng = np.random.default_rng(7)
tl = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'av/timeline.json'))
LN = {l['id']: l for l in tl['lines']}
# Fit a whole number of bars between the drop line and the end card, near 140 BPM.
DROP_ID = sys.argv[3] if len(sys.argv) > 3 else 'intro'
LIFT_ID = sys.argv[4] if len(sys.argv) > 4 else ''
DROP = LN[DROP_ID]['start']; END_HIT = LN['end']['start']
nb = round((END_HIT - DROP) / (4*60/140)); BAR = (END_HIT - DROP) / nb; BEAT = BAR/4
OFFSET = DROP - 2*BAR                # bar 0 starts here (may be slightly negative)
LIFT = LN[LIFT_ID]['start'] if LIFT_ID else None
DUR = float(sys.argv[1]) if len(sys.argv) > 1 else 23.5
N = int(DUR*SR); L = np.zeros(N); R = np.zeros(N)
t_ = lambda n: np.arange(n)/SR

def add(sig, at, gain=1.0, pan=0.0):
    if at < 0:
        sig = sig[int(-at*SR):]; at = 0
    i = int(at*SR)
    if i >= N: return
    s = sig[:N-i]*gain
    L[i:i+len(s)] += s*np.sqrt(0.5*(1-pan)); R[i:i+len(s)] += s*np.sqrt(0.5*(1+pan))
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def env(n, a, d):
    e = np.exp(-t_(n)/d); k = int(a*SR)
    if k: e[:k] *= np.linspace(0, 1, k)
    return e

def kick():
    n = int(.45*SR); t = t_(n)
    f = 45 + 110*np.exp(-t/0.035); ph = 2*np.pi*np.cumsum(f)/SR
    return np.tanh(1.6*np.sin(ph)*np.exp(-t/0.22)) + filt(rng.standard_normal(n), 'highpass', 3000)*np.exp(-t/0.004)*0.25
def snare():
    n = int(.35*SR); t = t_(n)
    noise = filt(rng.standard_normal(n), 'bandpass', [1200, 7000])*np.exp(-t/0.09)
    tone = np.sin(2*np.pi*190*t)*np.exp(-t/0.05)
    clap = sum(np.roll(filt(rng.standard_normal(n), 'bandpass', [900, 3500])*np.exp(-t/0.012), int(k*0.011*SR)) for k in range(3))
    return 0.7*noise + 0.35*tone + 0.5*clap
def hat(open_=False):
    n = int((.25 if open_ else .06)*SR); t = t_(n)
    return filt(rng.standard_normal(n), 'highpass', 7500, 4)*np.exp(-t/(0.07 if open_ else 0.014))
def saw(freq, n, detune=0.0):
    t = t_(n); out = np.zeros(n)
    f = freq*(1+detune)
    for k in range(1, int(5000/f)+1):
        out += np.sin(2*np.pi*k*f*t + rng.uniform(0, 6.28))/k
    return out*0.55
NOTE = lambda m: 440*2**((m-69)/12)
# Am  F  C  G   (one chord per bar)
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
ROOTS = [33, 29, 36, 31]   # 808 roots: A1 F1 C2 G1

def pad(chord, n):
    l = np.zeros(n); r = np.zeros(n)
    for m in chord + [chord[0]+12]:
        l += saw(NOTE(m), n, -0.004); r += saw(NOTE(m), n, 0.004)
    e = np.minimum(1, t_(n)/0.25) * np.minimum(1, (n/SR - t_(n))/0.15)
    return filt(l*e, 'lowpass', 1800), filt(r*e, 'lowpass', 1800)
def bass808(m, n):
    t = t_(n); f = NOTE(m)
    return np.tanh(2.2*np.sin(2*np.pi*f*t)*np.exp(-t/0.9)*np.minimum(1, t/0.005))*0.9
def pluck(m, n):
    t = t_(n); x = saw(NOTE(m), n)*np.exp(-t/0.12)
    return filt(x, 'lowpass', 3200)

bars = int(np.ceil((DUR-OFFSET)/BAR))
for b in range(bars):
    t0 = OFFSET + b*BAR; c = b % 4; n = int(BAR*SR)
    # pads all the way through (quieter in the intro, out after the end hit tail)
    lp, rp = pad(CHORDS[c], n)
    g = 0.10 if t0 < DROP else (0.07 if t0 >= END_HIT + BAR else 0.085)
    if t0 < 0:
        cut = int(-t0*SR); lp, rp = lp[cut:], rp[cut:]; i = 0
    else: i = int(t0*SR)
    k = min(len(lp), N-i)
    if k > 0: L[i:i+k] += lp[:k]*g; R[i:i+k] += rp[:k]*g
    groove = DROP <= t0 < END_HIT
    if groove:
        # half-time: kicks on 1 and the "and" of 2/3, snare on 3
        for kb in ([0, 1.5, 2.75] if b % 2 == 0 else [0, 0.75, 2.5, 3.25]):
            add(kick(), t0 + kb*BEAT, 0.9)
        add(snare(), t0 + 2*BEAT, 0.55)
        # 808 following the chord root
        add(bass808(ROOTS[c], int(BAR*SR)), t0, 0.55)
        # hats on 8ths, a 16th/triplet roll every other bar
        for h in range(8):
            add(hat(), t0 + h*BEAT/2, 0.16 + 0.05*(h % 2 == 0), pan=0.25)
        if b % 2 == 1:
            for r in range(6):
                add(hat(), t0 + 3*BEAT + r*BEAT/6, 0.10 + 0.012*r, pan=0.25)
        add(hat(True), t0 + 3.5*BEAT, 0.09, pan=-0.2)
        # light arp on chord tones
        arp = CHORDS[c] + [CHORDS[c][1]+12]
        for s in range(8):
            add(pluck(arp[[0, 1, 2, 3, 2, 1, 2, 3][s]] + 12, int(BEAT*SR)), t0 + s*BEAT/2, 0.05, pan=(-0.4 if s % 2 else 0.4))
    elif t0 < DROP:
        # intro: soft kick on beat 1 of bar 1 to build in
        if b == 1:
            for kb in (0, 2): add(kick(), t0 + kb*BEAT, 0.5)

# riser into the drop
n = int(min(DROP, 3.4)*SR); t = t_(n)
noise = rng.standard_normal(n); sweep = np.zeros(n)
for j in range(0, n, 2400):
    seg = noise[j:j+2400]
    fc = 300 + 9000*(j/n)**2
    sweep[j:j+len(seg)] = filt(seg, 'bandpass', [fc*0.6, min(fc*1.4, 20000)])
add(sweep*(t/t[-1])**2.2, DROP - n/SR, 0.18)
# impacts: drop and end card
def impact():
    n = int(2.2*SR); t = t_(n)
    boom = np.sin(2*np.pi*(38 + 60*np.exp(-t/0.08))*t)*np.exp(-t/0.6)
    crash = filt(rng.standard_normal(n), 'highpass', 4000)*np.exp(-t/0.7)
    return np.tanh(1.4*boom)*0.9 + crash*0.25
add(impact(), DROP, 0.7)
add(impact(), END_HIT, 0.65)
if LIFT: add(impact(), LIFT, 0.4)
add(kick(), END_HIT, 1.0)
add(bass808(ROOTS[0], int(2.5*SR)), END_HIT, 0.6)

# small reverb on the whole mix
ir_n = int(1.6*SR); ir = rng.standard_normal(ir_n)*np.exp(-t_(ir_n)/0.35); ir = filt(ir, 'lowpass', 6000); ir /= np.sqrt(np.sum(ir**2))
wetL = fftconvolve(L, ir)[:N]; wetR = fftconvolve(R, ir*np.roll(np.ones(1), 0))[:N]
L = L + 0.18*wetL; R = R + 0.18*wetR
# fade out the last second, soft limit, normalize
fo = int(1.2*SR); w = np.ones(N); w[-fo:] = np.linspace(1, 0, fo)**1.5
L *= w; R *= w
mx = max(np.max(np.abs(L)), np.max(np.abs(R)))
L = np.tanh(1.3*L/mx)/np.tanh(1.3); R = np.tanh(1.3*R/mx)/np.tanh(1.3)
st = (np.stack([L, R], 1)*0.89*32767).astype(np.int16)
with wave.open(sys.argv[5] if len(sys.argv) > 5 else 'av/music.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(st.tobytes())
print('music', DUR, 's  drop', round(DROP, 2), ' end hit', round(END_HIT, 2), ' bpm', round(240/BAR, 1), ' bars', nb)
