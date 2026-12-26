# Renders a sound-effects track from the events the stage logged.
import numpy as np, json, sys, wave
from scipy.signal import butter, sosfilt
SR = 48000; rng = np.random.default_rng(3)
ev = json.load(open(sys.argv[1])); DUR = float(sys.argv[2]); out = sys.argv[3]
N = int(DUR*SR); L = np.zeros(N)
t_ = lambda n: np.arange(n)/SR
filt = lambda x, k, f, o=2: sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
def tone(f0, f1, dur, dec):
    n = int(dur*SR); t = t_(n); f = f0 + (f1-f0)*(t/dur)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.minimum(1, t/0.003)
def pop():   return tone(980, 620, .09, .03)*0.8
def send():  return tone(520, 1180, .12, .06)*0.6
def join():  a = tone(880, 880, .22, .08); b = tone(1320, 1320, .22, .08); b = np.concatenate([np.zeros(int(.07*SR)), b])[:len(a)]; return (a+b)*0.35
def pop2():
    n = int(.12*SR); t = t_(n)
    return tone(380, 950, .12, .04)*0.7 + filt(rng.standard_normal(n), 'bandpass', [800, 4000])*np.exp(-t/.01)*0.3
def buzz():
    n = int(.32*SR); t = t_(n)
    sq = np.sign(np.sin(2*np.pi*140*t)) + np.sign(np.sin(2*np.pi*147*t))
    return filt(sq, 'lowpass', 1800)*np.minimum(1, (0.32-t)/0.04)*np.minimum(1, t/0.005)*0.25
def whoosh():
    n = int(.45*SR); t = t_(n); x = rng.standard_normal(n); y = np.zeros(n)
    for j in range(0, n, 1200):
        fc = 500 + 3500*np.sin(np.pi*j/n)
        y[j:j+1200] = filt(x[j:j+1200], 'bandpass', [fc*.6, fc*1.4])
    return y*np.sin(np.pi*t/t[-1])**2*0.5
def hit():
    n = int(.9*SR); t = t_(n)
    return np.tanh(1.5*np.sin(2*np.pi*(40+90*np.exp(-t/.05))*t)*np.exp(-t/.35))*0.8 + filt(rng.standard_normal(n), 'highpass', 2500)*np.exp(-t/.25)*0.18
def ding():
    n = int(1.1*SR); t = t_(n); f = 1568
    return sum(a*np.sin(2*np.pi*f*m*t)*np.exp(-t/d) for m, a, d in [(1, .6, .5), (2.76, .25, .25), (5.4, .12, .12)])*np.minimum(1, t/0.002)*0.6
FX = dict(pop=pop, send=send, join=join, pop2=pop2, buzz=buzz, whoosh=whoosh, hit=hit, ding=ding)
for e in ev:
    s = FX[e['type']]()*e.get('gain', 1); i = int(e['t']*SR)
    if i >= N: continue
    s = s[:N-i]; L[i:i+len(s)] += s
L /= max(1e-6, np.max(np.abs(L))); L *= 0.9
st = (np.stack([L, L], 1)*32767).astype(np.int16)
with wave.open(out, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(st.tobytes())
print('sfx events', len(ev))
