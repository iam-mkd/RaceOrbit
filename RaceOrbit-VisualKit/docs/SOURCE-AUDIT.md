# RaceOrbit source audit

The source of truth is RaceOrbit commit `1f05ea161783e778c525675577668e8e2d9aa030`. The checkout was cloned to a temporary directory and remained clean. I launched a second isolated copy of the Vite frontend without copying the upstream environment file. The source navigated successfully through Home, Settings and all four Explorer routes. The Replay baseline from that run shows loading. The upstream README's animated WebP supplies an additional populated Replay baseline.

| Evidence reviewed | Implementation decisions |
| --- | --- |
| README, PRODUCT, DESIGN, STATE and Architecture | Follow the shipped Floodlit layout, with an 84 px rail, 56 px header, asphalt palette, kerb navigation and single-selection shading. |
| App, widgets, settings and wallpaper TSX | Rebuild with semantic landmarks, local controls, a compact wallpaper composition and responsive CSS. |
| Countdown, Results, News, Standings, CircuitCard and RankList | Keep the original panel hierarchy and compact row treatment. Use a fixed promotional snapshot and offline fixtures. |
| Earth, useEarthTextures, CameraRig, geographic conventions and GLSL | Reuse the Earth/cloud/atmosphere GLSL and drive orbit and illumination from story time. Keep native controls and projected marker buttons addressable as DOM targets. |
| Overview, Pace, Strategy and race-domain calculations | Preserve race metrics, filters, classification, neutralisation bands, pit windows and before/after gap calculations. Convert canvas charts to inline SVG. |
| Replay, TrackMap, Telemetry, Panels, Moments and replay-domain calculations | Use the source draft's real Qatar outline, per-lap running order, weather and recorded car 12 sample. Support race playback and show gaps where a data channel is absent. |
| Upstream demo, Floodlit draft and live screenshots | Treat the shipped browser and published demo as complementary references. The demo dashboard has populated content and the original developer browser can show loading states or an overlay. |

## Provenance

- RaceOrbit source, design, demo references and original cloud texture are from the RaceOrbit authors. The upstream MIT notice is in `LICENSE`. [RaceOrbit repository](https://github.com/iam-mkd/RaceOrbit/tree/1f05ea161783e778c525675577668e8e2d9aa030)
- Day and night Earth imagery are NASA Earth Observatory Blue Marble Next Generation and Black Marble 2016. See `assets/textures/ATTRIBUTION.txt`. [NASA Earth Observatory](https://earthobservatory.nasa.gov/)
- The Three.js MIT notice is in `assets/three/LICENSE`. The Lucide ISC notice is in `assets/icons/LICENSE`. [Three.js](https://threejs.org/) · [Lucide](https://lucide.dev/)
- Event and circuit facts come from the upstream calendar and circuit records, which retain per-venue sources. The bundled fixtures and Qatar data derive from OpenF1. Standings were derived by upstream from race points in those fixtures and exclude sprint points. The archived headline text is credited to Autosport as in the original. These are fan-project demonstration fixtures. Replace or clear the relevant data and headlines before commercial distribution. [OpenF1](https://openf1.org/) · [Autosport](https://www.autosport.com/f1/)
