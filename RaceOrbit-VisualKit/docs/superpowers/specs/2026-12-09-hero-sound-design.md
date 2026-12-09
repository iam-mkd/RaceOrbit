# Hero cut sound design

## Intent
Add a short, polished sound layer to the 25 s "RaceOrbit in Depth" teaser. The style is the familiar tech-promo kind: soft whooshes on camera moves and cuts, glassy UI blips and ticks when panels land, and a low ambient bed. There is one real F1 moment, a car passing under the closing "RaceOrbit" title. The silent version stays available, because GitHub README videos start muted.

## Goals, non-goals and anti-goals
- Goals: every UI sound is generated in code and is deterministic (the same input gives the same mix); the cues line up with the story's cuts and moves; the final MP4 stays ≤10 MB; remixing never re-renders the picture.
- Non-goals: music, voice-over, sound in the other five stories.
- Anti-goals: F1 broadcast or onboard audio, loud or cartoonish effects, clipping.

## Approaches
- **Separate sound step (chosen):** a cue file next to `hero.json`; a script synthesises the effects, mixes in the recorded clip and adds the soundtrack to the finished MP4 without re-encoding the video (seconds to rerun).
- Mix inside the encode: one step, but every sound tweak costs a 10-minute re-render.
- Hand mix in an audio editor: most control, but it can't be regenerated from the repo.

## Source recording (user-supplied)
"Shanghai Formula 1 Grand Prix" by RTB45, Freesound #161971, CC BY 4.0 (credit required). Only a 4.5 s excerpt (226.8–231.3 s, one car pass-by peaking at 229.5 s) is committed as `audio/source/rtb45-shanghai-passby.flac`. The credit goes in `audio/CREDITS.md`, the root README's Hero cut section and `exports/samples/README.md`.

## Cue sheet (story seconds)
- 0–20 s: a low ambient bed (soft sine pad with filtered air) fades in, then fades out under the car.
- 0.3 s: a soft "power-on" shimmer as the globe appears.
- Each cut (5, 12, 19 s): a filtered-noise whoosh starting 0.6 s before the cut and rising into it, then a soft low thump on the cut.
- Focus pulls: a quiet glassy blip when each focus settles (times taken from the `stage` aperture/focus keys).
- 12–19 s strategy rack: four ticks, rising in pitch, one per band as it lands.
- Classification and facts: short blips at 20.4 s and 21.6 s as the table settles.
- 20.5–25 s: the car pass-by, peaking at 23.2 s as the title settles, plus one low hit at 23.3 s; everything fades to silence by 25 s.

## How it's built
- `stories/hero.audio.json`: the cue list (sound type, start time, gain, simple parameters such as pitch).
- `scripts/mix-audio.mjs`: synthesises each cue in Node at 48 kHz stereo, decodes the excerpt with FFmpeg, mixes, applies a limiter (peak ≤ −1 dBFS), writes `exports/hero/hero-sound.wav`, then makes `exports/hero/hero-sound.mp4` (video stream copied, AAC 160 kb/s).
- `npm run hero:audio` runs it; `npm run hero` gains it as the last step. `hero.mp4` stays silent.
- The gate: `hero-sound.mp4` has the same video stream as `hero.mp4`, plus one AAC stereo 48 kHz track of 25 s; size ≤10 MB; peak ≤ −1 dBFS.
- `exports/samples/raceorbit-in-depth.mp4` becomes the sound version.

## Left to the builder
Exact synthesis recipes and gains, chosen by ear-free rules: effects sit well under the car; the bed is quietest.
