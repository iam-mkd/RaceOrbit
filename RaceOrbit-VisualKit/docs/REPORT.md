# RaceOrbit VisualKit implementation report

## Delivered

- Standalone native browser composition and preview studio with local assets and data. The original RaceOrbit checkout remained clean. The new project has a separate Git history.
- Home, Overview, Pace, Strategy, Replay, Settings, and a dedicated wallpaper composition. Includes header and rail, compact and draggable panels, standings tabs, circuit selection, pit inspection, keyboard navigation, loading and empty states, and a wallpaper preview dialog.
- Deterministic story evaluator with scene cuts, fades, camera moves, timeline scrubbing, custom easing, chart and panel reveals, selection, globe lighting and animated track markers.
- Five authored stories, five MP4 excerpts, PNG frame export, WebM and GIF encoding, and PNG isolation with transparency.
- Reference captures, native screenshots, comparison sheet, resolution captures, browser and timeline tests, and an authoring guide.

## Visual comparison

The original frontend was served in isolation from commit `1f05ea161783e778c525675577668e8e2d9aa030`. Its Linux developer browser captures are 1440 × 900. The published Windows demo supplies the populated Home and Replay reference frames. I inspected comparison captures and then refined the globe size, Explorer spacing, chart ticks and axis labels, SVG pace points, strategy stop labels, and the icons.

| Area | Result and remaining differences |
| --- | --- |
| Shell and Explorer | The source colour tokens, rail and header geometry, panel boundaries, and major grid ratios carry over. Text wrapping and precise row heights vary with Linux font fallback and native browser controls. |
| Home | The same daytime, night, cloud and atmosphere assets are drawn with the original shading logic. This snapshot uses fixed illumination and cached example data. DOM marker rings and the globe camera framing differ from the production sprite and camera rig. |
| Pace | The chart uses source metric filters, axes and lap intervals, with native SVG strokes. Text measurement and trace rasterization differ from the upstream canvas. |
| Strategy | Stop labels, adjacent marker separation, compounds and gap details use the upstream state and formulas. The panel uses HTML and can wrap differently, especially in portrait. |
| Replay | The reference demo is Abu Dhabi with full replay data. VisualKit uses Qatar's recorded circuit outline, lap-crossing interpolation and a recorded car 12 telemetry sample. The animated positions and interval display are timing-line reconstructions. |
| Settings and wallpaper | Settings reproduce the major visual controls and layout affordances. The browser wallpaper is a separate visual composition with the Earth, starfield and cached widgets. |

Full visual parity remains unverified. The captures document the differences under the tested browser and data.

## Partial and untested functionality

- Full replay packs for the other rounds, continuous per-car telemetry, race radio audio, and sector detail equivalent to the native app are outside the delivered replay fixture. Team radio shows its empty state. Weather is a single recorded sample.
- Most auxiliary UI states have interactive or authored examples. Exhaustive original variants including every failure and data freshness state were not mapped one to one. Widgets move within a browser session. Persistent Windows desktop placement is not part of the visual toolkit.
- Output tests covered Chromium with software WebGL. Windows Bahnschrift/WebView2 parity, Firefox, Safari, hardware GPU speed, long-duration memory stability, and continuous 4K or 8K video encoding were not verified.
- All five stories run in the studio. The included videos are short excerpts. The export tool can address the entire timeline or a chosen interval.

## Decisions made during implementation

- Used Abu Dhabi for default Overview, Pace and Strategy, and Qatar for the populated offline replay. Retained source fixtures and distinguished derived standings and interpolated positions from real feed data.
- Use native proportional composition at every size. Portrait adds a stacked layout and scrollable dense content. It preserves the app's visual identity with a different composition.
- Kept the original system font stack. Unsupplied proprietary fonts fall back to the local platform. Kept all web assets local.
- Separated the studio and capture UI from the app. Capture operates through the same browser timeline at exact integer frame indices.

## Follow-up for full parity

Provide the licensed raw replay and telemetry packs plus radio media to extend the offline fixture set. A Windows Bahnschrift render and matching fixture clock, viewport and data would enable tighter pixel comparison. The supplied local preview, demos and export pipeline have no remaining account or installation blocker in the provisioned Cloud environment.

## Tested and measured

Chromium 156 with SwiftShader passed the browser suite and two timeline unit tests. The browser sampled each story every half-second, checked a representative 60 FPS frame per story for byte-identical PNG output after a backward seek, and reported zero monitored console errors or failed requests. Repeatedly switching low → high → low Earth quality returned byte-identical pixels in low quality.

| Check | Result |
| --- | --- |
| Desktop PNG captures | 1920 × 1080, 2560 × 1440, 3840 × 2160 and 7680 × 4320 |
| Portrait PNG captures | 1080 × 1920 and 2160 × 3840 |
| Additional compositions | 1:1 at 1080 × 1080, 4:5 at 1080 × 1350, 21:9 at 2520 × 1080 and custom 1372 × 822 |
| 8K Home Earth | 7680 × 4320 PNG with a 3072 × 1710 internal WebGL canvas |
| Overview PNG capture time | 0.39 s at 1080p, 1.53 s at 4K and 5.73 s at 8K in this environment |
| Story evaluation and heap | 17–42 ms for 20 frames of JavaScript evaluation per story at 960 × 540. Sampled JavaScript heap was 10–12 MiB. These figures exclude image encoding and GPU memory. |
| Export and decode | 30 FPS PNG sequences and MP4, WebM and GIF encodes. A 120-frame, 60 FPS strategy MP4. Isolated panel PNG verified with alpha from 0 to 255. |

The measured whole-frame mean absolute RGB difference on the three desktop Explorer pairs was 9.218 for Overview, 8.382 for Pace and 13.679 for Strategy on a 0–255 scale. This metric includes the large dark background, so use the visual pairs to inspect alignment and individual elements.

## Verification artifacts

- [Side-by-side visual comparison](comparison/side-by-side.jpg)
- [Whole-frame difference measurements](comparison/pixel-difference.json)
- [Browser test results and timing](test-results.json)
- [FFmpeg decode and image-alpha results](export-results.json)
- [8K Home capture](comparison/home-7680x4320.png)
- [Portrait Home](comparison/home-portrait.png) and [portrait Replay](comparison/replay-portrait.png)
