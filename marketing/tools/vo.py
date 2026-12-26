# Builds the voiceover track and a timeline with sentence and word timings.
import numpy as np, json, wave, re, sys
from piper_tts import PiperVoice, SynthesisConfig
SPK = int(sys.argv[1]) if len(sys.argv) > 1 else 368
v = PiperVoice.load('voices/libritts-high/en-us-libritts-high.onnx')
SR = 22050
# (scene id, text spoken, caption text, pause after in seconds)
LINES = [
 ('hook',   "Your group chat thinks they know ball.", "Your group chat thinks they know ball.", 0.18),
 ('prove',  "Make them prove it.", "Make them prove it.", 0.30),
 ('intro',  "This is Rings. Free brackets for the N F L playoffs, and both March Madness tournaments.", "This is Rings. Free brackets for the NFL playoffs and both March Madness tournaments.", 0.28),
 ('tap',    "Tap a team, and it moves on.", "Tap a team, and it moves on.", 0.22),
 ('fav',    "Short on time? Fill it with favorites.", "Short on time? Fill it with favorites.", 0.30),
 ('league', "Then start a league, and drop one link in the chat.", "Then start a league and drop one link in the chat.", 0.22),
 ('ring',   "Every tournament adds up, and whoever wins takes the ring.", "Every tournament adds up, and whoever wins takes the ring.", 0.40),
 ('end',    "Rings. Free, and no betting. Link in bio.", "Rings. Free, no betting. Link in bio.", 0.0),
]
# Short punchy lines come out rushed, so they get a slower pace than long ones.
PACE = {'hook': 1.14, 'prove': 1.22, 'intro': 1.0, 'tap': 1.06, 'fav': 1.06, 'league': 1.0, 'ring': 1.0, 'end': 1.12}
def cfg_for(sid):
    return SynthesisConfig(speaker_id=SPK, length_scale=PACE[sid], noise_scale=0.55, noise_w_scale=0.65, sentence_silence=0.0)

def trim(a, thr=0.012):
    env = np.convolve(np.abs(a), np.ones(220)/220, 'same')
    idx = np.where(env > thr)[0]
    if not len(idx): return a, 0
    s, e = max(0, idx[0]-180), min(len(a), idx[-1]+400)
    return a[s:e], s

def fade(a, ms=10):
    n = int(SR*ms/1000); w = np.linspace(0, 1, n)
    a[:n] *= w; a[-n:] *= w[::-1]; return a

out = []; t = 0.35; timeline = []   # small lead-in so the first word isn't clipped
for sid, spoken, cap, gap in LINES:
    a = np.concatenate([c.audio_float_array for c in v.synthesize(spoken, cfg_for(sid))])
    # join multi-sentence chunks already concatenated; trim edges, soft fades
    a, _ = trim(a); a = fade(a.astype(np.float32))
    dur = len(a)/SR
    # word timings: speech span weighted by word length plus punctuation pauses
    words = cap.split()
    weights = [len(re.sub(r'\W','',w))+1.5 for w in words]
    pauses = [0.9 if w.endswith((',',)) else 1.8 if w.endswith(('.','?')) and i < len(words)-1 else 0 for i,w in enumerate(words)]
    total = sum(weights)+sum(pauses); acc = 0; wt = []
    for w, wg, pz in zip(words, weights, pauses):
        wt.append({'w': w, 't': round(t + 0.04 + dur*0.96*acc/total, 3)}); acc += wg+pz
    timeline.append({'id': sid, 'text': cap, 'start': round(t, 3), 'end': round(t+dur, 3), 'words': wt})
    out.append((t, a)); t += dur + gap
total = t + 0.2
track = np.zeros(int(total*SR)+SR, np.float32)
for st, a in out:
    i = int(st*SR); track[i:i+len(a)] += a
track = track[:int(total*SR)]
track /= max(1e-6, np.max(np.abs(track))) / 0.9
with wave.open('av/vo_raw.wav', 'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((track*32767).astype(np.int16).tobytes())
json.dump({'duration': round(total, 3), 'lines': timeline}, open('av/timeline.json', 'w'), indent=1)
print('voiceover', round(total, 2), 's')
for l in timeline: print(f"{l['start']:6.2f}-{l['end']:6.2f}  {l['id']:7s} {l['text']}")
