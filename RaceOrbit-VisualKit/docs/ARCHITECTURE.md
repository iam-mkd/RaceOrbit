# VisualKit architecture

```text
stories/*.json → engine/timeline.js → {scene, state, targets, fade}
                                      ↓
data/*.json → scenes and components → engine/app.js → composition
                                      ↓
                                   engine/renderer.js
                                      ↓
                        studio controls or Playwright capture
```

- `components/` contains native SVG helpers, settings and the isolated Earth renderer. The Earth keeps one WebGL renderer across Home and Wallpaper. Original Earth, cloud, atmosphere and star materials share a world coordinate convention with DOM circuit markers. The stars draw only over the wallpaper scene.
- `scenes/` renders the RaceOrbit composition. A structural change remounts the necessary view from local data. High-frequency replay markers, clocks, chart cursor and WebGL uniforms update in place. Stable animation selectors use `data-target`.
- `data/` holds local race fixtures and pure calculations ported from the upstream TypeScript domains to JavaScript. The replay display interpolates markers along the recorded outline between measured lap crossings. Timing-line order and gaps come from local data. Recorded telemetry appears only for the supported driver and sample interval.
- `engine/timeline.js` samples keyframes at an absolute time using pure functions. `engine/renderer.js` decorates the resulting DOM with camera transform, highlight, opacity, reveal or text tracks. The studio's transport and the export script call the same evaluation path.
- The studio is a sibling of the composition. Capture mode removes it from layout and starts with the clock stopped. Browser capture evaluates integer frame indexes at the requested rate. FFmpeg reads the resulting PNG sequence.

## Composition and resolution

The desktop stage uses a 900 logical-pixel height. The aspect ratio determines the logical width, so a narrower landscape frame invokes the same one-column dashboard breakpoint as the app. The portrait stage uses a 600 logical-pixel width. It moves the globe above a scrolling dashboard and reflows Explorer columns vertically. Scaling the resulting composition uniformly to the output size preserves aspect and proportions. Browser CSS and SVG remain vector-rendered up to screenshot rasterization.

The original JPEG texture tiers are bundled. WebGL caps the canvas's longest internal edge at 3072 pixels and uses a density cap of four. Large exports therefore upscale the globe's canvas while HTML and SVG draw at the final viewport resolution. Hardware and screenshot memory limits vary by Chromium installation. WebGL availability is required for the Earth and wallpaper imagery. The rest of the app works when Earth imagery fails.

## Two-pass 3D pipeline

Stories with `layers` and `stage` (see `docs/STORIES.md`) render in two passes. Pass 1, `scripts/capture-layers.mjs`, plays the story in SwiftShader Chromium and, for each frame, screenshots every layer of the active clip: declared layers through `visualKit.isolate(targets)` on a transparent background, and `rest` through `visualKit.exclude(targets)`. Both hide elements with `visibility:hidden`, so every layer stays pixel-aligned with the flat frame. It writes `<out>/layers/<layer>/frame-NNNNNN.png` and a `manifest.json`. Pass 2, `scripts/render-stage.mjs`, drives `stage/index.html`, a Three.js compositor that places each layer as a plane at its depth, scaled to cancel perspective, runs the stage camera, and blurs each layer by its own circle of confusion before compositing back to front. It writes `<out>/frames/` and encodes them with FFmpeg. Camera and focus changes re-run only pass 2, and `--from/--to` limit either pass to a frame range.

## Preview and capture API

`window.visualKit.setStory(id)` and `setScene(name, state?)` resolve after the scene's initial assets are ready. `seek(seconds)` and `renderFrame(index, fps)` resolve after evaluating that time. `setSize(width,height)` sets composition dimensions. Set the automation viewport separately to capture actual output pixels. `info()` exposes current scene, story, time, duration and dimensions. `isolate(names)` takes a target name or an array of names, hides everything else and makes the root transparent. `exclude(names)` is the inverse: it hides those targets and keeps the rest opaque. Both return the names that matched no element, and passing `null` clears the mode. `loadStory(object)` registers a story object that is not in the bundled set and selects it, which is how the capture scripts play stories from a file.

The supplied test and capture helpers use Chromium. The runtime needs a static HTTP server for modules and JSON. After loading, it makes no external API requests.
