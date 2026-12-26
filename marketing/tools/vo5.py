# Voiceover for the leagues ad, made with Kokoro (voice af_heart).
# Writes av3/vo.wav and av3/timeline.json with line and word timings.
import numpy as np, json, re, sys, soundfile as sf
from kokoro_onnx import Kokoro
VOICE = sys.argv[1] if len(sys.argv) > 1 else 'af_heart'
k = Kokoro('voices/kokoro/kokoro-v1.0.onnx', 'voices/kokoro/voices-v1.0.bin')
SR = 24000
# id, spoken text, caption text, pause after (s)
HOOKS = {
 'a': [('hook1', "This app crowns a champion for every sport.", "This app crowns a champion for every sport.", 0.18),
       ('hook2', "And one champion of everything.", "And one champion of everything.", 0.26)],
 'b': [('hook1', "Why does your fantasy league die in January?", "Why does your fantasy league die in January?", 0.24),
       ('hook2', "Rings keeps your league going all year.", "Rings keeps your league going all year.", 0.26)],
 'c': [('hook1', "One free app. Six sports.", "One free app. Six sports.", 0.14),
       ('hook2', "One league with your friends, all year.", "One league with your friends, all year.", 0.26)],
}
VARIANT = sys.argv[2] if len(sys.argv) > 2 else 'a'
LINES = HOOKS[VARIANT] + [
 ('start',  "Start a league on Rings, and send your friends one link.", "Start a league on Rings, and send your friends one link.", 0.22),
 ('sports', "The NFL, college football, the NBA, MLB, and March Madness, men's and women's.", "The NFL, college football, the NBA, MLB, and March Madness, men's and women's.", 0.22),
 ('modes',  "Brackets for every playoff, and fantasy for every season.", "Brackets for every playoff, and fantasy for every season.", 0.20),
 ('ring',   "Win a sport, you earn its ring.", "Win a sport, you earn its ring.", 0.16),
 ('champ',  "Most rings at the end of the year is the champion of everything.", "Most rings at the end of the year is the champion of everything.", 0.40),
 ('end',    "It's free, link in bio.", "It's free. Link in bio.", 0.0),
]
SPEED = 1.08

def envelope(a, win=240):
    return np.convolve(np.abs(a), np.ones(win)/win, 'same')

def trim(a, thr=0.008):
    e = envelope(a); idx = np.where(e > thr)[0]
    if not len(idx): return a
    return a[max(0, idx[0]-240):min(len(a), idx[-1]+600)]

def fade(a, ms=12):
    n = int(SR*ms/1000); w = np.sin(np.linspace(0, np.pi/2, n))**2
    a = a.copy(); a[:n] *= w; a[-n:] *= w[::-1]; return a

def speech_segments(a, thr=0.012, min_gap=0.11):
    # spans of speech separated by pauses longer than min_gap
    on = envelope(a, 480) > thr; segs = []; i = 0; n = len(a); gap = int(min_gap*SR)
    while i < n:
        if on[i]:
            j = i
            while j < n:
                if not on[j]:
                    k = j
                    while k < n and not on[k] and k-j < gap: k += 1
                    if k-j >= gap or k >= n: break
                    j = k
                else: j += 1
            segs.append((i/SR, j/SR)); i = j
        else: i += 1
    return segs

def word_times(cap, a, t0):
    words = cap.split()
    # phrases split at punctuation; pair them with detected speech spans when counts match
    phrases, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r'[,.?]$', w): phrases.append(cur); cur = []
    if cur: phrases.append(cur)
    segs = speech_segments(a)
    if len(segs) != len(phrases):
        segs = [(segs[0][0], segs[-1][1])] if segs else [(0, len(a)/SR)]
        phrases = [words]
    out = []
    for ph, (s, e) in zip(phrases, segs):
        wts = [len(re.sub(r"[^A-Za-z']", '', w)) + 1.2 for w in ph]; tot = sum(wts); acc = 0
        for w, wt in zip(ph, wts):
            out.append({'w': w, 't': round(t0 + s + (e-s)*acc/tot, 3)}); acc += wt
    return out

t = 0.30; track = []; timeline = []
for lid, spoken, cap, gap in LINES:
    a, sr = k.create(spoken, voice=VOICE, speed=SPEED, lang='en-us')
    assert sr == SR
    a = fade(trim(a.astype(np.float32)))
    timeline.append({'id': lid, 'text': cap, 'start': round(t, 3), 'end': round(t+len(a)/SR, 3), 'words': word_times(cap, a, t)})
    track.append((t, a)); t += len(a)/SR + gap
total = t + 0.3
out = np.zeros(int(total*SR) + SR, np.float32)
for st, a in track:
    i = int(st*SR); out[i:i+len(a)] += a
out = out[:int(total*SR)]; out *= 0.9/np.max(np.abs(out))
sf.write(f'av5/vo-{VARIANT}.wav', out, SR, subtype='PCM_16')
json.dump({'duration': round(total, 3), 'voice': VOICE, 'lines': timeline}, open(f'av5/timeline-{VARIANT}.json', 'w'), indent=1)
print('voiceover', round(total, 2), 's')
for l in timeline: print(f"{l['start']:6.2f}-{l['end']:6.2f} {l['id']:8s} {l['text']}")
