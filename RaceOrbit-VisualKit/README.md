# RaceOrbit VisualKit

RaceOrbit VisualKit is a standalone, offline-ready browser composition and story studio for the RaceOrbit Formula 1 interface. The scene uses native HTML, CSS and SVG. The Earth uses the original RaceOrbit shaders and a local copy of Three.js.

## Start the studio

From this directory, run:

```sh
python3 -m http.server 3000
```

Open `http://localhost:3000/`. Use **Scene** to explore a composition or **Story** to load a demo. **Play** resumes from the current frame. **Restart** returns to the first frame. Use the timeline or arrow keys on its focused slider to step frame by frame. **Presentation** hides the studio, **Escape** returns to it, and **Fullscreen** uses the browser's fullscreen API.

The viewport fits the chosen output aspect ratio into the available browser space. The **Resolution** label controls the output composition, and the render command sets the actual image dimensions. Select **Custom** to enter dimensions. The direct composition routes support query parameters, for example `/?clean&scene=wallpaper` or `/?clean&story=world&width=1080&height=1920`. Clean story links load paused at the first frame. In the studio, start playback before entering Presentation.

The original font stack prefers the operating system's Bahnschrift. The Linux reference and exports use the system fallback. A Windows browser with Bahnschrift installed uses the original face. No proprietary fonts are bundled.

## Demonstrations

| Story | Duration | Sequence |
| --- | ---: | --- |
| Meet RaceOrbit | 23 s | Earth and dashboard reveal, then the four Explorer views |
| The World of Formula 1 | 24 s | Earth flight from Austin through Silverstone and Suzuka to Yas Marina |
| Beyond the Finish Line | 21 s | Latest results, classification and two-driver pace comparison |
| The Art of Race Strategy | 20 s | Qatar pit windows, tyre stints and gaps around stops |
| Relive the Race | 23 s | Qatar running order, track movement, a jump to a race moment and recorded telemetry |

Race Explorer uses all 23 bundled 2026 race fixtures for Overview, Pace and Strategy. The offline replay is Qatar. Its SVG circuit comes from recorded position data, the cars use interpolated lap timing, and one section around 30 minutes includes recorded car 12 telemetry. The team radio panel shows the offline empty state.

## Render frames and video

Install the development tooling and Chromium. FFmpeg is required for the optional video encoders. Start the local server before running the examples.

```sh
npm install
npx playwright install chromium
npm test

npm run render -- --story replay --width 1920 --height 1080 --fps 30 \
  --start 1 --seconds 3 --out exports/replay-preview --format mp4 --format webm

npm run render -- --story strategy --width 1280 --height 720 --fps 60 \
  --out exports/strategy-60

npm run render -- --scene replay --width 1920 --height 1080 \
  --isolate followed-driver --out exports/driver-alpha
```

Each run creates a new `frames/` directory and writes a manifest recording output settings and frame count. Omit `--seconds` to render the rest of a story. `--format gif` adds a palette-generated GIF. Use `CHROMIUM_PATH` to point at an installed Chromium and `VISUALKIT_URL` to target a different local HTTP server. MP4 and the tested WebM configuration have opaque video output. Use isolated PNGs for alpha.

## Hero cut

`npm run hero` captures every layer of the `hero` story at 3840 × 2160 (a multi-hour run, about 1.3 GB), renders the depth-of-field composite at 1920 × 1080 and encodes `exports/hero/hero.mp4`. Start the static server first (`npm run serve`); both passes load pages from it, and `--out` and `--file` resolve against the kit root. FFmpeg and ffprobe must be on `PATH`; `npm run hero` checks both before capturing. Set `CHROMIUM_PATH` to use an installed Chromium. `npm run test:hero` includes an encode check that fails without FFmpeg.

The final step, `scripts/mix-audio.mjs` (also `npm run hero:audio`), synthesizes the sound design from `stories/hero.audio.json` plus a trimmed car pass-by, and muxes it onto the silent video as `exports/hero/hero-sound.mp4` (AAC, 48 kHz stereo); `hero.mp4` stays silent.

Car pass-by: "Shanghai Formula 1 Grand Prix" by RTB45 (https://freesound.org/people/RTB45/sounds/161971/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), trimmed.

- [Story authoring](docs/STORIES.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Source audit and credits](docs/SOURCE-AUDIT.md)
- [Implementation report](docs/REPORT.md)
- [Progress log](STATE.md)
