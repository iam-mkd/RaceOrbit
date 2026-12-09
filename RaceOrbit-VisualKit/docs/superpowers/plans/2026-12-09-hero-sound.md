# Hero Cut Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a deterministic, code-synthesised sound layer plus one CC BY car pass-by to the hero cut, producing `exports/hero/hero-sound.mp4` without re-rendering the picture.

**Architecture:** A pure synthesis/mix module (`scripts/audio-synth.mjs`) turns a cue list into a 48 kHz stereo Float32 buffer. A CLI (`scripts/mix-audio.mjs`) loads `stories/hero.audio.json`, decodes the committed excerpt with FFmpeg, mixes, writes a WAV, muxes it onto `hero.mp4` with the video stream copied, then gates the result with ffprobe.

**Tech Stack:** Node 24 (ESM, `node:test`), FFmpeg/ffprobe on PATH.

**Spec:** `docs/superpowers/specs/2026-12-09-hero-sound-design.md`

## Global Constraints
- Sample rate 48000 Hz, 2 channels; mix length exactly `duration × 48000` samples (25 s → 1,200,000 frames).
- Deterministic: no `Math.random`; noise comes from a seeded PRNG (mulberry32, seed from the cue's `seed`, default 1).
- Final peak ≤ −1 dBFS (linear 0.891); soft limiter, then hard clamp to that ceiling.
- Output `exports/hero/hero-sound.mp4`: video stream copied from `hero.mp4`, one AAC stereo 48 kHz track at 160 kb/s, `+faststart`, duration 25 s ± 0.05, size ≤ 10,000,000 bytes. `hero.mp4` stays silent and untouched.
- Excerpt: `audio/source/rtb45-shanghai-passby.flac`, cut from 226.8 s for 4.5 s of Freesound #161971 ("Shanghai Formula 1 Grand Prix" by RTB45, CC BY 4.0), resampled to 48 kHz stereo.
- Credit line (verbatim): `Car pass-by: "Shanghai Formula 1 Grand Prix" by RTB45 (https://freesound.org/people/RTB45/sounds/161971/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), trimmed.`
- No F1/FIA logos or broadcast audio. No music.

## Review Focus
1. Missing FFmpeg → clear message (reuse `scripts/check-ffmpeg.mjs`), no half-written output.
2. Missing `exports/hero/hero.mp4` → error naming `npm run hero:render`.
3. A cue past the story's end or with an unknown `type` → validation error naming the cue index (unit test).
4. A loud cue stack → limiter keeps the peak ≤ −1 dBFS (unit test with many overlapping hits).
5. Re-running produces byte-identical WAV (unit test: two mixes hash equal).

---

### Task 1: Synthesis and mix module

**Files:**
- Create: `scripts/audio-synth.mjs`
- Test: `tests/audio.test.js` (add to the `test` script's `node --test` list)

**Interfaces:**
- Produces:
  - `validateCues(cues: object, duration: number): string[]` — errors; empty when valid. Sheet shape: `{duration, cues: Cue[]}`; Cue: `{type, at, gain?, pitch?, length?, fadeIn?, fadeOut?, seed?, src?}` (`src` only for `clip`).
  - `TYPES = ['bed','shimmer','whoosh','thump','blip','tick','hit','clip']`
  - `renderCue(cue, rate): {left: Float32Array, right: Float32Array}` for every type but `clip`.
  - `mix(cues, duration, rate, clips: Record<string,{left,right}>): {left, right}` — sums cues at `round(at×rate)`, `clip` cues read `clips[cue.src]`, applies gain, fade-in/out (`fadeIn`, `fadeOut` seconds), then `limit`.
  - `limit(buf, ceiling=0.891)`: tanh-style soft knee above 0.7 × ceiling, then clamp.
  - `encodeWav({left,right}, rate): Buffer` — 16-bit PCM RIFF.
- Recipes (builder tunes gains; keep each recognisable): `bed` sine 55 Hz + 110 Hz at −30 dB with low-passed noise; `shimmer` 3 detuned sines 1.2–2.4 kHz with 0.6 s decay; `whoosh` band-passed noise whose centre sweeps 300→3000 Hz over `length` (default 0.6 s) starting at `at`, loudest at the end; `thump` 60 Hz sine with pitch drop and 0.25 s decay; `blip` 1.6 kHz × `pitch` sine, 80 ms decay, slight stereo spread; `tick` 2.4 kHz × `pitch` click, 30 ms; `hit` thump + low noise burst, 0.8 s decay.

- [ ] **Step 1: Write failing tests** in `tests/audio.test.js`:
  - `validateCues` rejects `{type:'boom'}` (message contains `cue 0` and `boom`) and `at: 26` with duration 25.
  - `mix` of `{duration:2, cues:[{type:'blip',at:0.5}]}` returns 96000 frames per channel; non-zero energy near 0.5 s, silence before.
  - 40 overlapping `hit` cues at gain 4 → max |sample| ≤ 0.891.
  - Two `mix` runs of the same cues → `encodeWav` buffers equal; `encodeWav` length = 44 + frames × 4.
- [ ] **Step 2:** `node --test tests/audio.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement `scripts/audio-synth.mjs`.
- [ ] **Step 4:** `node --test tests/audio.test.js` → PASS; `npm test` still passes.
- [ ] **Step 5:** Commit `Add deterministic sound synthesis for the hero cut`.

### Task 2: Cue sheet, excerpt, mux and gate

**Files:**
- Create: `stories/hero.audio.json`, `audio/source/rtb45-shanghai-passby.flac`, `audio/CREDITS.md`, `scripts/mix-audio.mjs`
- Modify: `package.json` (add `"hero:audio":"node scripts/mix-audio.mjs"`, append `&& node scripts/mix-audio.mjs` to `hero`), README Hero cut section, `exports/samples/README.md`, `docs/STORIES.md`, `docs/export-results.json`, `STATE.md`, `exports/samples/raceorbit-in-depth.mp4`

**Interfaces:**
- Consumes: everything Task 1 produces.
- `mix-audio.mjs` args: `--story hero` (default), `--out exports/hero` (default). Reads `stories/<story>.audio.json`, writes `<out>/hero-sound.wav` and `<out>/hero-sound.mp4`.

- [ ] **Step 1: Cut the excerpt** (one-off, from the user's file):
  `ffmpeg -ss 226.8 -t 4.5 -i "C:/Users/mrinm/Downloads/161971__rtb45__shanghai-formula-1-grand-prix.wav" -ar 48000 -ac 2 audio/source/rtb45-shanghai-passby.flac`. Write `audio/CREDITS.md` with the credit line.
- [ ] **Step 2: Write `stories/hero.audio.json`** with `duration: 25` and these cues (times are story seconds, from `hero.json`'s stage tracks):
  - `bed` at 0, length 21, fadeIn 2, fadeOut 1.5
  - `shimmer` at 0.3
  - `blip` at 1.4 (cards-left lands), 1.9 pitch 1.12 (cards-right), 3.6 pitch 0.9 (focus to cards-right)
  - `whoosh` at 4.4, 11.4, 18.4 (length 0.6, so each peaks into the cut); `thump` at 5, 12, 19
  - `blip` at 5.6 (map), 9.4 pitch 1.12 (leader)
  - `tick` at 12.6, 14.4, 16, 17.6 with pitch 1, 1.12, 1.26, 1.5 (bands a–d)
  - `blip` at 20.4 (classification), 21.6 pitch 1.12 (facts)
  - `clip` src `passby` at 20.5, fadeIn 0.8, fadeOut 0.6 (excerpt peak at 2.7 s → 23.2 s); `hit` at 23.3
- [ ] **Step 3: Implement `scripts/mix-audio.mjs`:** check FFmpeg (as `check-ffmpeg.mjs` does), require `<out>/hero.mp4` (else error naming `npm run hero:render`), `validateCues` (throw joined errors), decode the FLAC to f32le stereo 48 kHz via `ffmpeg -f f32le -` stdout, `mix`, `encodeWav`, then `ffmpeg -i hero.mp4 -i hero-sound.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -ar 48000 -movflags +faststart -shortest hero-sound.mp4`, then ffprobe gate per Global Constraints (video stream params equal `hero.mp4`'s; fail lists every mismatch). Print `Mixed <path> (<bytes> bytes, peak <dBFS>)`.
- [ ] **Step 4: Run** `npm run hero:audio` → prints Mixed …, exit 0. ffprobe shows h264 + aac, 25 s.
- [ ] **Step 5: Wire up:** copy `hero-sound.mp4` over `exports/samples/raceorbit-in-depth.mp4`; refresh its entry in `docs/export-results.json` (add the audio stream fields `codec_name, sample_rate, channels`); add the credit line to README Hero cut section and `exports/samples/README.md`; one line in `docs/STORIES.md` on `hero.audio.json`; update `STATE.md`.
- [ ] **Step 6:** `npm test` passes; `node tests/hero.mjs` still passes.
- [ ] **Step 7:** Commit `Add the hero cut soundtrack`.
