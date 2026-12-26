# Rings marketing videos

**Current ad: `stage4.html` + `timeline4.json`** ("Every group chat has a Jake"): built with `tools/vo4.py`, `tools/music3.py`, `tools/sfx.py` (sound effects from the stage's event log) and `tools/rec4.js`.

Previous ad: `stage3.html` + `timeline3.json` (leagues with friends, every sport). Built with `tools/vo3.py` (Kokoro TTS, voice af_heart), `tools/music3.py` (original beat timed to the voiceover) and `tools/rec3.js` (record + mix).

Older cuts:

- `stage.html`: the first silent cut (captions + app demo).
- `stage2.html` + `timeline.json`: the voiceover ad. Scenes and word-by-word captions follow the voiceover timing.
- `tools/vo.py`: makes the voiceover with Piper TTS (voice `en-us-libritts-high`, speaker 368) and writes `timeline.json`.
- `tools/music.py`: makes the original background beat (140 BPM, drop on "This is Rings", hit on the end card).
- `tools/rec2.js`: records `stage2.html` with Playwright and mixes voice and music with ffmpeg (music ducks under the voice).

Rebuild order: `vo.py` → copy `timeline.json` here → `music.py` → serve the repo folder → `rec2.js v NAME` and `rec2.js h NAME "Play free today"`. Paths inside the scripts point to a scratch folder; adjust them for your machine.

## Credits

Current ad voice: Kokoro TTS (Apache 2.0). Older voiceover cut: Piper TTS `en-us-libritts-high`, LibriTTS dataset (CC BY 4.0, credit required).
Music: original, made for Rings.
