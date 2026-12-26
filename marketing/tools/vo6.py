# Goated voiceover, made in connected chunks so the delivery flows like real speech.
# Each chunk can hold several lines; lines are split back out at the longest pauses.
import numpy as np, json, re, sys, soundfile as sf
from kokoro_onnx import Kokoro
VOICE = sys.argv[1] if len(sys.argv) > 1 else 'af_heart'
k = Kokoro('voices/kokoro/kokoro-v1.0.onnx', 'voices/kokoro/voices-v1.0.bin')
SR = 24000; SPEED = 1.04
# chunks: list of (pause after chunk, [(id, spoken, caption)])
CHUNKS = [
 (0.30, [('hook', "Okay, who's actually the goat of your group chat?", "Okay, who's actually the GOAT of your group chat?"),
         ('prove', "Because now you can prove it.", "Because now you can prove it.")]),
 (0.26, [('start', "It's called Goated. You start a league, drop one link in the chat, and everybody's in.", "It's called Goated. You start a league, drop one link in the chat, and everybody's in.")]),
 (0.24, [('sports', "Then you play all year. The NFL, college football, the NBA, MLB, and March Madness, men's and women's.", "Then you play all year. The NFL, college football, the NBA, MLB, and March Madness, men's and women's.")]),
 (0.26, [('modes', "Brackets for every playoff. Fantasy for every season.", "Brackets for every playoff. Fantasy for every season."),
         ('ring', "Win a sport, you get its ring.", "Win a sport, you get its ring.")]),
 (0.38, [('champ', "Most rings at the end of the year? That's your goat.", "Most rings at the end of the year? That's your GOAT.")]),
 (0.00, [('end', "Goated. It's free. Link in bio.", "Goated. It's free. Link in bio.")]),
]
env = lambda a, w=240: np.convolve(np.abs(a), np.ones(w)/w, 'same')
def trim(a, thr=0.008):
    idx = np.where(env(a) > thr)[0]
    return a[max(0, idx[0]-240):min(len(a), idx[-1]+600)] if len(idx) else a
def fade(a, ms=12):
    n = int(SR*ms/1000); w = np.sin(np.linspace(0, np.pi/2, n))**2; a = a.copy(); a[:n] *= w; a[-n:] *= w[::-1]; return a
def pauses(a, thr=0.012, min_gap=0.09):
    on = env(a, 480) > thr; out = []; i = 0; n = len(a)
    while i < n:
        if not on[i]:
            j = i
            while j < n and not on[j]: j += 1
            if (j-i)/SR >= min_gap and i > 0 and j < n: out.append((i/SR, j/SR))
            i = j
        else: i += 1
    return out
def speech_spans(a, cuts):
    # spans of audio between chosen cut points
    edges = [0.0] + [c for c in cuts] + [len(a)/SR]
    return [(edges[i], edges[i+1]) for i in range(len(edges)-1)]
def word_times(cap, a, t0, s0, s1):
    seg = a[int(s0*SR):int(s1*SR)]
    words = cap.split(); phrases, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r'[,.?]$', w): phrases.append(cur); cur = []
    if cur: phrases.append(cur)
    ps = pauses(seg)
    # speech parts inside this line
    parts, last = [], 0.0
    for p0, p1 in ps: parts.append((last, p0)); last = p1
    parts.append((last, len(seg)/SR))
    parts = [(x, y) for x, y in parts if y - x > 0.06]
    if len(parts) != len(phrases):
        ids = np.where(env(seg) > 0.008)[0]
        parts = [(ids[0]/SR, ids[-1]/SR)] if len(ids) else [(0, len(seg)/SR)]; phrases = [words]
    out = []
    for ph, (x, y) in zip(phrases, parts):
        wts = [len(re.sub(r"[^A-Za-z']", '', w)) + 1.2 for w in ph]; tot = sum(wts); acc = 0
        for w, wt in zip(ph, wts): out.append({'w': w, 't': round(t0 + s0 + x + (y-x)*acc/tot, 3)}); acc += wt
    return out

t = 0.25; placed = []; timeline = []
for gap, lines in CHUNKS:
    text = ' '.join(sp for _, sp, _ in lines)
    a, sr = k.create(text, voice=VOICE, speed=SPEED, lang='en-us'); assert sr == SR
    a = fade(trim(a.astype(np.float32)))
    cuts = []
    if len(lines) > 1:
        # cut at the clear pause nearest to where each line should end, by its share of the text
        ps = [p for p in pauses(a) if p[1]-p[0] >= 0.12] or pauses(a)
        dur = len(a)/SR; chars = [len(sp) for _, sp, _ in lines]; acc = 0
        for c in chars[:-1]:
            acc += c; target = dur*acc/sum(chars)
            best = min(ps, key=lambda p: abs((p[0]+p[1])/2 - target))
            cuts.append((best[0]+best[1])/2); ps = [p for p in ps if p is not best]
        cuts.sort()
    for (lid, sp, cap), (s0, s1) in zip(lines, speech_spans(a, cuts)):
        ids = np.where(env(a[int(s0*SR):int(s1*SR)]) > 0.008)[0]
        st = t + s0 + (ids[0]/SR if len(ids) else 0); en = t + s0 + (ids[-1]/SR if len(ids) else s1-s0)
        timeline.append({'id': lid, 'text': cap, 'start': round(st, 3), 'end': round(en, 3), 'words': word_times(cap, a, t, s0, s1)})
    placed.append((t, a)); t += len(a)/SR + gap
total = t + 0.3
out = np.zeros(int(total*SR) + SR, np.float32)
for st, a in placed: i = int(st*SR); out[i:i+len(a)] += a
out = out[:int(total*SR)]; out *= 0.9/np.max(np.abs(out))
sf.write('av6/vo.wav', out, SR, subtype='PCM_16')
json.dump({'duration': round(total, 3), 'voice': VOICE, 'lines': timeline}, open('av6/timeline.json', 'w'), indent=1)
print('voiceover', round(total, 2), 's')
for l in timeline: print(f"{l['start']:6.2f}-{l['end']:6.2f} {l['id']:7s} {l['text']}")
