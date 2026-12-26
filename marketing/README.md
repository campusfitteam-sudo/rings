# Rings marketing videos

- `stage.html`: the first silent cut (captions + app demo).
- `stage2.html` + `timeline.json`: the voiceover ad. Scenes and word-by-word captions follow the voiceover timing.
- `tools/vo.py`: makes the voiceover with Piper TTS (voice `en-us-libritts-high`, speaker 368) and writes `timeline.json`.
- `tools/music.py`: makes the original background beat (140 BPM, drop on "This is Rings", hit on the end card).
- `tools/rec2.js`: records `stage2.html` with Playwright and mixes voice and music with ffmpeg (music ducks under the voice).

Rebuild order: `vo.py` → copy `timeline.json` here → `music.py` → serve the repo folder → `rec2.js v NAME` and `rec2.js h NAME "Play free today"`. Paths inside the scripts point to a scratch folder; adjust them for your machine.

## Credits

Voice: Piper TTS `en-us-libritts-high`, trained on the LibriTTS dataset (CC BY 4.0, https://www.openslr.org/60/). Include this credit where you post the videos.
Music: original, made for Rings.
