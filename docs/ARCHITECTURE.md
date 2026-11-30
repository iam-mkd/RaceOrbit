# RaceOrbit — Architecture

Status: M1 (foundation), M2 (globe), M3 (circuits) implemented; M4 (demo schedule), M5 (widgets + settings) implemented. M6 (validation + release) done, see [VALIDATION.md](VALIDATION.md). M7 (keyboard widget move, news featuring, half frame rate, overlay label) approved. M8 (official 2026 F1 calendar, dates only) approved. M9 (dropped venues, standings, results) approved.

## 1. Environment (inspected 2026-11-27)

| Item | Found |
|---|---|
| OS | Windows 11 Home 10.0.26300 |
| Node / npm | 24.22.1 / 12.2.1 |
| Rust | 1.100.0 (rustup, `%USERPROFILE%\.cargo\bin` — **not on PATH** in non-login shells) |
| MSVC | Visual Studio Build Tools 2026 (VC x86/x64 tools present) |
| WebView2 | Evergreen 158.0.4370.45 |
| GPUs | NVIDIA RTX 3050 Ti Laptop (4 GB) **and** AMD Radeon integrated (hybrid laptop) |

## 2. Stack and verified versions

Versions pinned after checking npm peer-dependency ranges on 2026-11-27.

| Layer | Package | Version | Note |
|---|---|---|---|
| Shell | Tauri (crate `tauri` "2", CLI) | 2.12.x | crates.io latest is 3.0 alpha; we stay on stable 2 |
| UI | React / react-dom | 19.3.1 | R3F 9 requires `>=19 <19.4` |
| 3D | three | 0.187.0 | |
| 3D | @react-three/fiber | 9.8.2 | no drei: the camera rig is custom (≈150 lines) |
| State | zustand | 5.1.0 | `persist` middleware for settings |
| Build | Vite / @vitejs/plugin-react | 8.4.0 / 6.3.0 | |
| CSS | Tailwind (+ @tailwindcss/vite) | 4.3.5 | tokens via `@theme` |
| Lang | TypeScript | **6.0.3** | TS 7 exists, but typescript-eslint 8.74 supports `<6.1` |
| Test | Vitest | 5.1.2 | |
| Lint | ESLint 10 + typescript-eslint + react-hooks 7 | | |
| Assets | sharp | 0.34 | build-time only |

No backend, no server, no SQLite yet (settings fit in WebView storage).

## 3. Module boundaries

```
src/
  app/        App shell: layout, global hotkeys, load/error states
  globe/      Rendering only. Canvas host, Earth/cloud/atmosphere layers,
              starfield, shaders, quality presets, camera rig
    orbit.ts  Pure, DOM-free camera model (unit-tested)
  geo/        Pure math: lat/lon <-> scene vectors, subsolar point
  state/      Zustand stores (settings, persisted)
  platform/   Native integration boundary (Tauri window state). The only
              place that imports @tauri-apps/api
  dev/        Performance sampler + overlay (dev tooling)
  styles/     Design tokens
src-tauri/    Rust shell. Window creation only for now
scripts/      Asset pipeline and measurement tools
raw-assets/   Original downloaded imagery (source of truth for textures)
public/textures/{low,high}/  Generated runtime textures
```

Added in M3–M5: `domain/` (Championship, Circuit, RaceWeekend, Session types),
`data/providers/` (`ScheduleProvider` interface + `DemoScheduleProvider`), `sim/`
(demo timing simulator), `widgets/` (pure layout model, persisted layout store
`raceorbit.layout` v1, `WidgetFrame`). Widget drags write `left/top` to the DOM
and commit to the store once on release, so dragging never re-renders React.

## 4. Rendering design

- **Earth fixed in world space, camera orbits.** `latLonToVector3` matches three's
  SphereGeometry UVs (verified per-vertex in a test), so markers, textures and
  the sun share one frame.
- **Rests on the user's country.** The home location is resolved offline from
  the OS time zone (`geo/userLocation.ts`) using IANA `zone.tab`, compiled by
  `npm run timezones` into `geo/timezones.generated.ts`, with ICU legacy
  aliases: Windows reports `Asia/Calcutta`, not `Asia/Kolkata`. If the zone
  isn't recognised, it falls back to the locale's region. There is no
  geolocation permission, no network call, and nothing is stored. Accuracy is
  country level: the zone's principal city.
- **No ambient spin (user decision, after M2 review).** The globe rests. When
  a featured event is set (`state/featuredLocationStore.ts`, fed by the M4
  schedule with the circuit of the current or next session), the camera glides
  there. The glide is a smootherstep tween over 1.2–3.5 s, scaled by distance,
  taking the short way across the antimeridian. It returns there 6 s after the
  user drags away. A drag cancels a glide, and reduced motion shortens it to
  0.5 s. The `rotationSpeed` setting was removed (settings v2 migration).
- **Circuit markers (M3).** One `Points` draw call for all circuits (5 draw
  calls in total). The vertex shader hides far-side markers with a horizon test
  (`dot(n, normalize(cam - p))`), and `globe/markers.ts` holds the same math for
  CPU picking: the few markers are projected and the nearest one within 14 px
  wins. Hover and selection are uniforms, so pointer movement never re-renders
  React. A click selects; `CameraRig` calls `GlobeOrbit.focus` and keeps the
  circuit as home while it is selected.
- **Real sun.** Subsolar point computed from UTC (low-precision almanac formula,
  tested against 2024/2025 equinox and solstices, and equation of time). The
  terminator you see is today's real one. Updated once per minute.
- **One custom ShaderMaterial per layer** (Earth, clouds, atmosphere, stars):
  4 draw calls total. No post-processing, no normal maps, no ray-marched
  atmosphere. Earth shader: Lambert + soft terminator, ocean glint (mask derived
  from the Blue Marble palette), cloud shadows, threshold-masked city lights,
  limb haze. Atmosphere: back-face shell with analytic limb falloff.
- **Frame-time based.** All motion uses `delta`, exponential smoothing with
  `1 - exp(-k·dt)`, and exact integration of inertia decay. Tested at 60 Hz,
  144 Hz and uneven frame times. Deltas clamped to 100 ms after pauses.
- **Render policy** (`GlobeCanvas`):
  - window minimised or hidden → `frameloop="never"` (zero GPU work)
  - ambient animation off → `"demand"` (frames only during input/transitions)
  - half frame rate setting on → `"demand"` + `HalfRefreshDriver`, which
    invalidates on every 2nd rAF (72 fps on 144 Hz, even pacing); input and
    camera glides invalidate themselves and stay at full rate
  - otherwise → `"always"` at display refresh; no fractional cap (avoids judder)
- **Quality presets** (low / medium / high): texture tier (2K/4K), sphere
  segments (64/96/128), DPR cap (1/1.5/2), MSAA, anisotropy, star count.
  Switching MSAA recreates the WebGL context by design.
- **Resource lifetime.** Geometries, materials and textures are created
  imperatively and disposed in effect cleanups; on a quality change the old
  texture set stays bound until the new one has loaded, then is disposed.
  Overlay shows `geo`/`tex`/`prog` counts to spot leaks.
- **No React re-renders per frame.** Per-frame state lives in refs/uniforms;
  the perf overlay writes text directly to the DOM twice a second.

## 5. Important tradeoffs

| Decision | Why | Cost |
|---|---|---|
| Custom camera rig instead of drei OrbitControls | frame-rate-independent damping, geographic targets for M3 fly-to, testable | own code to maintain |
| Custom shaders instead of MeshStandardMaterial | day/night blend and city lights need custom work anyway; cheaper | less "physically based" |
| Procedural clouds (generated once at build time) | NASA cloud file not reachable; no license risk | less realistic than satellite clouds |
| Settings in WebView localStorage (zustand persist) | zero native code; works in dev browser too | tied to WebView2 profile; move to Tauri store/file if needed |
| No fractional frame cap; optional half refresh | requirement: no judder | 144 Hz screens render 144 fps by default (see §7); half refresh is a setting |
| TypeScript 6 not 7 | lint tooling compatibility | none practical |

## 6. Asset and data licensing

| Asset | Source | License |
|---|---|---|
| `day.jpg` | NASA Earth Observatory, Blue Marble Next Generation, Aug 2004, topography + bathymetry, 5400×2700 | NASA imagery, public domain; credit "NASA Earth Observatory" requested |
| `night.jpg` | NASA Earth Observatory, Black Marble 2016 color, 3600×1800 | public domain, same credit |
| `clouds.jpg` | generated by `scripts/prepare-assets.mjs` | original |
| App icon | SVG in `scripts/prepare-assets.mjs` | original |
| Fonts | Segoe UI Variable / Cascadia (ship with Windows; not bundled) | system fonts, not redistributed |

NASA's media guidelines: imagery is free to use, but the NASA insignia/logo must
not be used and no NASA endorsement may be implied. Attribution file:
`public/textures/ATTRIBUTION.txt`.

Data restrictions (for M4):
- F1 and MotoGP names, logos, team branding, and official live timing are
  trademarked or proprietary. Use plain text championship names only. No logos,
  no scraping of official timing or schedules.
- M8 (user decision 2026-11-28): the 2026 F1 calendar (venues + weekend dates,
  facts) is entered by hand from formula1.com, cross-checked on Wikipedia, and
  cited in `data/calendar2026.ts`. No scraper, no runtime fetch. Session times,
  results and standings still need a licensed provider.
- M9 (user decision 2026-11-28, replaces the line above for standings and
  results): both are fetched at runtime from Jolpica-F1 (`data/jolpica.ts`, the
  only network host in the CSP) and cached in localStorage
  (`state/f1DataStore.ts`; re-requested after 10 minutes). License CC BY-NC-SA
  4.0: credit shown in each widget, **non-commercial use only** — replace or get
  permission before any commercial release.
- The demo schedule, leaderboard and news must be **labeled demo or fictional**.
  Real schedules later come only through a licensed provider behind a
  `ScheduleProvider` interface.
- Circuit coordinates are geographic facts. `data/circuits.ts` takes each from
  the circuit's English Wikipedia article (cited per record) and a test
  cross-checks it against the OpenStreetMap feature (within 1 km).

## 7. Measured performance (M2, re-measured M6)

Method: debug Tauri build, Vite dev server, 1440×900 window, display 144 Hz at
DPR 1. `scripts/measure-perf.mjs` reads frame stats over WebView2's debug port,
10 s per preset, and `scripts/measure-process.ps1` reads CPU, GPU-engine and
memory counters for the app plus its WebView2 processes.

**WebView2 rendered on the AMD integrated GPU, not the RTX 3050 Ti.** The
renderer string was `ANGLE (AMD Radeon(TM) Graphics, D3D11)`.

| Preset | fps | mean ms | p99 ms | long frames | render CPU ms | tris |
|---|---|---|---|---|---|---|
| low | 142.8 | 7.00 | 10.4 | 2 | 0.45 | 8.9k |
| medium | 142.9 | 7.00 | 10.0 | 1 | 0.40 | 20.3k |
| high | 144.1 | 6.94 | 7.9 | 0 | 0.32 | 36.2k |

The first run, with the camera closer, measured high at 121 fps and p99 18 ms.
Pulling the camera back fixed it.

| State (medium) | CPU (1 core = 100%) | GPU 3D engine | Private mem |
|---|---|---|---|
| Animating, focused | 106 % | 73 % | 940 MB |
| Animation off (demand), idle | 2 % | 0.2 % | 924 MB |
| Minimised, before fix | 108 % | 75 % | 903 MB |
| Minimised, after fix | 1.6 % | 0.2 % | 930 MB |

**Release build** (`npm run tauri build`, LTO, served from `tauri.localhost`
under the production CSP), Medium, animating, focused:
143.6 fps, p99 9.4 ms, 1 long frame in 10 s, CPU 88% of one core (5.5% of
the machine), iGPU 3D engine 60%, private memory 695 MB, working set 808 MB,
across 7 processes. The installer (NSIS, unsigned) is 3.4 MB and the exe is 5.3 MB.

Notes:
- GPU % is the integrated GPU's 3D engine at 144 fps. Most of that is the cost
  of presenting 144 frames per second, not shader work. See §8, "frame pacing".
- Memory is the sum over all 7 WebView2 processes (browser, GPU, renderer,
  utility). See the M6 breakdown below.
- WebView2 keeps `document.visibilityState` as `visible` when the window is
  minimised. `platform/windowVisibility.ts` fixes this by reading Tauri's
  `isMinimized()`.

### M6 release re-measure (2026-11-27)

Release build, 1440×900, 144 Hz, DPR 1, window focused, **AMD iGPU** (the RTX 3050 Ti is
not used by WebView2; no `--force_high_performance_gpu`). Preview Browser pane closed so it
did not share the iGPU.

| Preset | fps | mean ms | p99 ms | long frames | render CPU ms | draws | tris |
|---|---|---|---|---|---|---|---|
| low | 144.0 | 6.94 | 7.4 | 0 | 0.22 | 5 | 8.9k |
| medium | 144.0 | 6.94 | 7.5 | 0 | 0.22 | 5 | 20.3k |
| high | 144.0 | 6.94 | 7.8 | 0 | 0.30 | 5 | 36.2k |

p99 improved from 9.4–10.4 ms (M2) to 7.4–7.8 ms. Process counters (Medium, animating):
CPU 66% of one core (4.1% of the machine), iGPU 3D engine 45% (M2 release: 88% / 60%).
Minimised: CPU 3.9% of one core, GPU 0.1%. 0 React commits in 10 s at 144 fps.
Installer 3.4 MB, exe 5.3 MB (unchanged).

**Memory breakdown** (private bytes, after a fresh load at each step):

| State | Total (7 procs) | GPU process | Renderer | GPU shared / dedicated |
|---|---|---|---|---|
| Medium (4K textures, MSAA, DPR ≤1.5) | 754–920 MB | 650–806 MB | ~50 MB | 350–430 / ~80 MB |
| Low (2K textures, no MSAA) | 744 MB | 630 MB | 51 MB | 73 / 85 MB |
| High | 842 MB | 721 MB | 58 MB | 276 / 78 MB |
| Navigated to about:blank afterwards | 604 MB | 500 MB | 41 MB | 262 / 55 MB |

- Our JS heap is ~9 MB. The renderer (DOM, JS, React) is ~50 MB. The browser, utility and crashpad
  processes, plus the raceorbit.exe host, add ~60 MB.
- Almost everything else is the GPU process. On an iGPU, "shared" GPU memory is system RAM and is
  counted in that process's private bytes.
- Expected texture cost: high tier (day 4K, night 4K, clouds 2K) is 96 MB RGBA with mipmaps. Low
  tier is 24 MB. Low vs Medium differs by 170 MB: textures, MSAA and larger buffers.
- A clean WebView2 baseline could not be isolated. After navigating to about:blank, the GPU process
  keeps ~500 MB (allocator pools are not returned). So ~500 MB is an upper bound for
  "WebView2 + ANGLE baseline", and our scene costs roughly 150–400 MB on top. Readings vary by
  ~150 MB between runs.
- Method: scratch CDP scripts plus `\GPU Process Memory(pid_*)` counters (not in `scripts/`).

## 8. Risks — Windows desktop wallpaper integration (not implemented)

1. **No official API.** Live wallpapers rely on the undocumented trick of
   sending `0x052C` to Progman and parenting a window behind the desktop icons
   (WorkerW). Windows 11 24H2 changed this window hierarchy and broke existing
   wallpaper engines for a while. Future updates can break it again.
2. **Input.** Behind the icons, the globe gets no clicks or drags. Interaction
   needs a separate "companion" window mode, or a low-level mouse hook, which
   carries anti-cheat and AV risk.
3. **Occlusion.** A wallpaper is almost always covered by maximised windows.
   WebView2 does not report this, as we measured for minimise. Native occlusion
   detection, foreground-window rect checks and fullscreen-game detection are
   needed to pause rendering.
4. **Power and GPU selection.** On hybrid laptops WebView2 uses the iGPU, which
   is good for battery. Forcing the dGPU, via the Chromium
   `--force_high_performance_gpu` flag in `additionalBrowserArgs`, costs
   battery. Pause on battery saver.
5. **Frame pacing.** Rendering at 144 Hz all day is wasteful for an ambient
   wallpaper. A half-refresh setting (render every 2nd vsync, judder-free)
   exists since M7; a low-power ambient preset (e.g. on battery) does not yet.
6. **Multi-monitor and DPI.** This needs one window per monitor, or one
   spanning window, with mixed DPI. Explorer restarts destroy the WorkerW
   parent, so the app must re-attach.
7. **WebView2 runtime.** It is evergreen and shared. Its behaviour can change
   underneath us. An installer can pin a fixed runtime, at roughly +150 MB.

## 9. Milestones

| | Scope | Status |
|---|---|---|
| M1 | Tauri + React + TS strict, structure, design tokens, launches on Windows | done |
| M2 | Earth, real sun lighting, night lights, clouds, atmosphere, stars, camera rig, quality presets, perf overlay, measurement; glide-to-featured-event instead of spin | **approved** |
| M3 | Circuit dataset (8 circuits, verified coordinates), markers, picking, fly-to, selection highlight, circuit card | **approved** |
| M4 | Domain models, `ScheduleProvider` + demo provider, countdown pill, schedule, circuit card, demo timing simulator, fictional news | **approved** |
| M5 | Widget frame (drag, hide, compact/expanded, opacity, reset layout), settings panel, persistence tests | **approved** |
| M6 | Full validation, release-build performance, limitations, demo | **approved** |
| M7 | Keyboard widget move, news posts feature their circuit (hold stack), half frame rate setting, overlay frameloop label fix | **approved** |
| M8 | Official 2026 F1 calendar (23 rounds, dates only), 16 more circuits with time zones, round-based countdown, season-over state | **approved** |
| M9 | Cancelled/relocated venues on the globe, live standings and top-10 race results (Jolpica-F1, cached), round guard | **approved** |

## 10. Commercial roadmap (designed for, not built)

Wallpaper host (native Rust: WorkerW attach plus an occlusion watcher), tray
icon, autostart (tauri-plugin-autostart), multi-monitor, offline-first data
cache, licence activation (no network dependency for basic use), signed NSIS/MSI
(EV/OV code-signing certificate), auto-update (tauri-plugin-updater with signed
manifests), more championships through provider plugins, and a licensed
live-timing provider. No telemetry without explicit opt-in.
