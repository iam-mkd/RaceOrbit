# RaceOrbit VisualKit progress

- M1 source audit started from RaceOrbit commit `1f05ea161783e778c525675577668e8e2d9aa030`. Isolated reference frontend dependency install succeeded. Reviewed app and Explorer structure, desktop layout, design tokens, Earth shading, demo media, fixtures and replay draft data.
- The standalone project uses original NASA textures, shaders, domain calculations and bundled local fixtures. The source checkout is separate.

- M1 reference capture produced original Home and the four Explorer views at 1440 × 900. The published demo supplies a separate populated replay reference. The original browser could access bundled results without replay network data.
- M2–M4 implemented native Floodlit shell, original GLSL Earth, draggable dashboard panels, settings, wall controls, and the four Explorer views. Replay is scoped to Qatar with recorded track geometry, one telemetry sample, and interpolated car movement.
- M5–M7 implemented declarative timeline evaluation, browser studio, responsive compositions, and five local stories. Browser verification and export validation are next.

- M8 rendered five MP4 excerpts, replay WebM and GIF, a 60 FPS strategy sequence and transparent isolated driver PNG. FFmpeg decoded all video samples and ffprobe metadata is kept in `docs/export-results.json`.
- M9 original browser references now include Settings and Wallpaper. Browser automation passed scene, interaction, 30/60 FPS frame, resolution and deterministic reverse-seek checks. A portrait review identified which dashboard and replay panels fell below the first frame, so the portrait layout was refined to bring the results, running order and telemetry higher.

- M9 final portrait reflow passed the complete browser suite. Verified all requested dimensions, five aspect presets and a custom size. Confirmed byte-identical representative frames after backward seeking for each story, and low/high/low Earth quality switching. Full replay coverage and pixel-perfect visual equivalence remain open.
- M10 completed README, source audit, architecture, authoring guide, implementation report, test records, reference and comparison captures, render samples, and the standalone project archive.

## Task: 3D hero cut (README teaser), started 2026-12-09

Approved:
- New `hero` story, built for 3D from the start. The five existing stories stay unchanged.
- 16:9, 20–30 s, silent, H.264 MP4 at 1080p30, ≤10 MB, shown in the GitHub README.
- Shot list: globe orbit → replay map focus pull → strategy rows rack → classification and pull-back with title card.
- Approach A: Pass 1 captures per-layer transparent PNGs to disk, Pass 2 is a Three.js compositor with per-layer DoF, then FFmpeg.

Decisions (my calls, in the design doc):
- Up to 5 layers per clip, including `rest`. Strategy rows are grouped into depth bands.
- Layers are scaled to cancel perspective, so the default camera reproduces the flat frame.
- Scene changes are defocus cuts. No 2D camera or fade in the hero story.
- Runs locally only. Pass 2 may use the GPU.

Approved: design doc. Plan written: docs/superpowers/plans/2026-12-09-hero-cut-3d.md (6 tasks).
Done: tasks 1–5 (capture modes, stage evaluation, layer capture, compositor, render driver).
Done: task 6, the `hero` story (four beats, 2–4 layers each, defocus cuts at 5/12/19 s). Tuned on a 1× preview in `exports/hero-preview`: capture 607 s for 750 frames (333 MB of layers), GPU render 256 s (319 MB of frames). `validateStage` now rejects unknown `layer.<name>.<prop>` tracks.
Done: final review fixes (strategy bands drawn back to front, z-order validation, hero flat-equivalence check `test:hero-flat`, bt709 tags, FFmpeg pre-checks, docs).
Done: 2× capture into `exports/hero` (30 min, 942 MB, 750 frames) and GPU render of all 750 final frames into `exports/hero/frames` (316 MB). Spot-check of 9 frames: ship-ready.
Done: encoded `exports/hero/hero.mp4` (25 s, 1920×1080, 30 fps, 750 frames, 8.66 MB, bt709 tagged via `setparams`); encode gate passes; copied to `exports/samples/raceorbit-in-depth.mp4`, ffprobe entry in `docs/export-results.json`.
Done: soundtrack `exports/hero/hero-sound.mp4` (`npm run hero:audio`; synth cues in `stories/hero.audio.json` plus trimmed RTB45 pass-by, CC BY 4.0 credit in README and `audio/CREDITS.md`); copied to `exports/samples/raceorbit-in-depth.mp4`.
Left: listen and tune sound levels; user calls: "Selec…" ghost near ANT row (frames ~470–540, partial recapture 360–569), crane vs orbit opening, merge/PR/keep for `feat/hero-cut`.
Open for the user: faint "Selec…" hint text behind the ANT row at 15–18 s (needs a partial recapture); the opening uses a vertical crane rather than the "slow orbit" in the shot list.
Note: `--disable-lcd-text` makes all captures grayscale-AA, so `docs/comparison/*.png` will differ when regenerated; this is intended.
Design: docs/superpowers/specs/2026-12-09-hero-cut-3d-design.md
