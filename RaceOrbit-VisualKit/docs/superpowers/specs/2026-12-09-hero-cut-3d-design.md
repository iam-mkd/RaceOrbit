# Hero cut with 3D depth of field — design

## Intent

A 20–30 s, 16:9, silent teaser for the GitHub README. A visitor deciding whether to install should see the app as if filmed by a real camera: UI parts floating at different depths, parallax as the camera moves, and focus pulls with real lens blur. Everything stays deterministic: frames come from the virtual clock, and the same input always gives the same video.

## Goals

- One new story, `hero`, choreographed for 3D from the start (the five existing stories stay as they are).
- Four beats (approved shot list):
  - 0–5 s: Home globe, slow orbit, cards drift in at different depths.
  - 5–12 s: Push into Replay. The circuit map is sharp and the running order soft behind it, then a focus pull to the leader card.
  - 12–19 s: Strategy (Explorer). Tyre-stint rows fan out in depth and focus racks row to row.
  - 19–25 s: Finish classification lands, the camera pulls back to the full dashboard, then the title card.
- Output: 1920×1080, 30 fps H.264 MP4, ≤10 MB (GitHub's free attachment limit), autoplays muted in the README.
- Iterating on the camera and focus must not require recapturing the UI.

## Non-goals

- Audio, vertical or square cuts, GIF output.
- Retrofitting 3D into the five existing stories.
- Real-time preview of the 3D in the studio. A single-frame preview page is enough.
- Settings and Wallpaper scenes.

## Anti-goals (a failure even if it runs)

- Text that is soft when it is meant to be in focus.
- Halos or fringes where a sharp layer overlaps a blurred one.
- Layers that misalign, so a card visibly "pops" when it leaves its place in the dashboard.
- Flicker or non-determinism between renders of the same frame.
- Any F1 or FIA logo, including on the title card. Team logos are allowed (project policy).

## Constraints

- The runtime stays native HTML/CSS/SVG/JS. Three.js is used only by the Earth component and the new compositor page.
- A static server is needed (`npm run serve`). Capture uses Playwright Chromium with SwiftShader (software GL), which is slow but deterministic.
- The globe canvas's longest internal edge is capped at 3072 px, so at a 2× capture the globe is slightly upscaled. This is acceptable because the globe is mostly defocused.
- Disk: about 750 frames × 3–5 layers of 3840×2160 transparent PNGs, probably 5–12 GB under `exports/hero/` (gitignored). This is temporary and can be deleted after encoding. F: has about 258 GB free.
- **At most 5 layers per clip, including `rest`** (my call). This caps disk use and capture time. Strategy rows are grouped into 3–4 depth bands, and focus racks from band to band, not across about 20 single rows.
- **Runs locally only, not in CI** (my call: the teaser is rendered once, and runners have about 14 GB of disk). Pass 1 keeps SwiftShader, as `render.mjs` does now. Pass 2 may use the hardware GPU for speed. Byte-identical determinism is checked on the same machine only.

## Approaches considered

- **A. Two passes, with layers stored on disk (chosen).** Pass 1 captures every layer of every frame as a transparent PNG. Pass 2 is a Three.js page that places them as planes, runs the 3D camera and focus, and writes final frames for FFmpeg. Camera and focus tweaks re-run only pass 2. Costs disk space.
- **B. One pass, with screenshots handed straight to Three.js.** No disk cost, but every camera tweak recaptures the UI, which makes fine focus work slow. Rejected.
- **C. Drawing the HTML into a canvas in the page (html2canvas-style).** Mis-renders SVG, CSS filters and the WebGL globe, which this UI relies on. Rejected.
- **DoF method:** blur each layer separately by its circle of confusion, then composite back to front. This was chosen over Three.js's single-buffer `BokehPass`, which leaves halos at layer edges.

## Design

### 1. Runtime: layer capture modes (`studio/main.js`, `studio/studio.css`)

- `visualKit.isolate(names)` accepts a string or an array, and shows only those targets on a transparent background (it currently takes one name).
- New `visualKit.exclude(names)`: shows everything except those targets. Used for the "rest" (back) layer. Its background stays opaque.
- Both hide elements with `visibility:hidden`, as `isolate` does today, so layout never shifts and every layer is pixel-aligned with the flat frame.
- `isolate(null)` / `exclude(null)` clear the mode.
- **The slot a card leaves on the `rest` layer shows the dashboard background behind the card** (my call). This reads as the card having physically lifted off. Choreography keeps that slot covered while a card is sharp and near its home position. A slot is visible only while its card is drifting in or out, faded, or defocused. If the empty slot looks wrong in preview frames, the fallback is to hide only the card's content and keep its panel in `rest`.

### 2. Story format: `stories/hero.json`

The existing `{id,title,duration,clips[]}` format, plus two optional keys that `engine/timeline.js` ignores today:

- `clips[i].layers`: `[{ "name": "map", "targets": ["circuit-map"], "z": 0.4 }, …]`, listed back to front. An implicit `rest` layer (`exclude` of every listed target) sits at `z: 0`. `z` is depth in front of the rest plane, in composition heights.
- Top-level `stage.tracks`: keyframe tracks in the same `[time, value, curve]` format, sampled by the existing `sample()`. Properties are camera `x,y,z`, `yaw,pitch,roll`, `fov`, `focus` (a distance, or a layer name resolved to that layer's depth), `aperture` (blur strength), and per-layer overrides `layer.<name>.z|x|y|opacity` so cards can "drift in" in depth.
- Hero clips use `fade: 0` and no 2D `camera` track. Scene changes are **defocus cuts**: the compositor ramps aperture or focus so the frame goes fully soft, the cut happens at peak blur, then focus comes back (my call: no dual-scene frames are needed and it reads as cinematic). The final title card is a compositor overlay.
- New pure helper `evaluateStage(story, t)` in `engine/timeline.js` returns `{camera, focus, aperture, layers:[{name,z,x,y,opacity}]}` for the active clip, plus the clip index for the frame.

### 3. Pass 1: `scripts/capture-layers.mjs`

- Viewport 3840×2160 (2×, so pushes up to 2× stay sharp). Output: `exports/hero/layers/<layer>/frame-NNNNNN.png` plus `manifest.json` (fps, frame count, per-frame clip index, layer list, logical size).
- Per frame: `renderFrame(i, fps)`, then for each layer of the active clip: set `isolate`/`exclude`, take a screenshot (`omitBackground` for isolated layers). Reuses `launch`/`openCapture` from `scripts/browser.mjs`.
- Flags: `--from/--to` frame range, to resume or re-run a part.

### 4. Pass 2: `stage/index.html` + `stage/compositor.js` + `scripts/render-stage.mjs`

- The compositor page is served by the same static server. Query `?frame=N` renders one frame (single-frame preview in a normal browser). Playwright loops over frames and screenshots the canvas at 1920×1080.
- Each layer is a textured plane sized to the logical composition, at depth `z`. It uses a perspective camera, and the default camera framing reproduces the flat frame exactly (fov and distance chosen so the rest plane fills the frame 1:1).
- **Every layer is scaled to cancel perspective at its own depth** (my call), so from the default camera it lands exactly where it sits in the flat frame. Depth shows only through parallax once the camera moves. `layer.<name>.x|y` are offsets from that home position, in composition units.
- DoF per layer: render the plane into its own render target, apply a separable variable-radius blur where each pixel's radius = `aperture × |1/depth − 1/focus|` (per-pixel depth, so tilted planes blur along their tilt), in premultiplied alpha, then composite back to front.
- Encode: FFmpeg H.264 `yuv420p`, `+faststart`, two-pass or CRF tuned to stay ≤10 MB. It reuses the codec arguments from `render.mjs`.
- npm scripts: `hero:capture`, `hero:render`, `hero` (both, then encode).

### 5. Verification

- Unit (`node --test`): `evaluateStage` sampling, layer-name focus resolution, clip boundaries.
- Browser:
  - **Flat-equivalence:** with the default camera and aperture 0, and each layer at its real depth (not 0), compositing all layers equals the plain `render.mjs` frame within a small per-pixel tolerance on 5 sample frames (one per beat plus a cut). This proves alignment and alpha handling.
  - **Determinism:** rendering the same stage frame twice is byte-identical.
  - **Focus:** on a focus-pull frame, the in-focus layer's edge sharpness is above a threshold, and an off-focus layer's is below.
- Output check: `ffprobe` duration, 1920×1080, 30 fps, size ≤10 MB. Record in `docs/export-results.json`.

## Left to the builder

- Exact keyframes, depths and easing for each beat (refined by looking at preview frames). Which `data-target` names form each beat's layers Existing targets include `globe`, `countdown-value`, `circuit-map`, `running-order`, `followed-driver`, `telemetry`, `strategy-stints`, `tyre-stints`, `strategy-row-*`, `classification`, `race-facts` and `application-header`. Add `data-target` IDs with the existing `id()`/`card()` helpers where a beat needs a group that has none, such as a Home standings widget or a strategy-row band.
- The blur kernel's implementation details and maximum radius.
- Title-card typography: use the app's tokens and the RaceOrbit name only.
