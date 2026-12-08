# RaceOrbit

**A motorsport companion for Windows where the 3D Earth is the interface.**

RaceOrbit keeps the Formula 1 season on a live, real-time globe. The Earth is lit by
the real sun, so day and night move across it as they do outside. The globe rests on
the circuit of the race weekend that is next or under way, and the panels around it
show the countdown, the championship standings and the race results.

![RaceOrbit demo: the globe rests on Abu Dhabi (next round, purple strobe), glides to Spa when a news post is opened, and glides back when it is closed](docs/media/raceorbit-demo.gif)

![Windows 11](https://img.shields.io/badge/Windows-11-0078D4)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![three.js](https://img.shields.io/badge/three.js-r187-000000)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Status: prototype](https://img.shields.io/badge/status-prototype-orange)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

> **Prototype.** RaceOrbit is a personal, non-commercial project. Milestones M1–M9 are
> done (see [Status](#status-and-roadmap)). It is not affiliated with Formula 1, the FIA
> or any team.

## Why

Race calendars are lists of dates in time zones you have to convert. RaceOrbit puts
them where they happen. You see at a glance where the next race is, whether it is day
or night there, and how long until the weekend starts, without opening a browser.

## Features

- **Real-time Earth.** NASA day and night imagery, city lights on the night side,
  drifting clouds and an atmosphere. Lighting follows the real subsolar point for the
  current UTC time.
- **The whole 2026 F1 calendar on the globe.** All 23 rounds and their 24 circuits as
  clickable markers. The cancelled Saudi Arabian round (Jeddah) and the relocated
  Bahrain round (Sakhir, run at Sepang) are shown with grey crosses.
- **Live status at a glance.** The next round's circuit strobes **kerb red**. During a race
  weekend it strobes **green**. Past rounds look normal.
- **Countdown pill.** "Next · R23 Abu Dhabi Grand Prix · in 3d 02h", and "This weekend
  · ends in …" while it runs. After the last round it reads "Season complete".
- **Standings and results.** Drivers' and constructors' standings, and the top 10 of
  every finished race, from [Jolpica-F1](https://github.com/jolpica/jolpica-f1). Cached
  locally, so they still show offline.
- **The globe goes where the story is.** Click a circuit to fly there and open its card
  (round, dates, coordinates). Open a news post and the globe glides to its circuit,
  then glides back when you close it. News is the five latest headlines from Autosport's F1 RSS feed.
- **Your desktop, your layout.** Every panel can be dragged (or moved with the arrow
  keys), compacted, hidden and made more or less transparent. The layout is
  remembered.
- **Light on the machine.** One canvas, 5 draw calls, nothing rendered while
  minimised, and an optional half frame rate (72 fps on 144 Hz, about half the GPU
  load).

## Download and run

Build the installer yourself (see [Build from source](#build-from-source)). It ends up in
`src-tauri/target/release/bundle/nsis/RaceOrbit_0.1.0_x64-setup.exe` (about 3.4 MB).
WebView2 is preinstalled on Windows 11. The installer is unsigned, so SmartScreen may
ask before it runs.

## Controls

| Input | Action |
|---|---|
| Drag / mouse wheel | Rotate the globe (with inertia) / zoom |
| Click a circuit marker | Fly there and open its card; Esc, × or a click on empty globe closes it |
| Click a news headline that names a circuit | The globe glides there; click again or Esc to return |
| Leave the globe for 6 s | It glides back to the featured round (or to your country, between seasons) |
| Drag a panel header, or Tab to it and use the arrow keys | Move the panel (Shift: bigger steps) |
| − / + and × on a panel | Compact / expand, hide |
| ⚙ or Ctrl+, | Settings: quality, clouds, animation, half frame rate, reduced motion, panels, reset layout |
| Ctrl+Shift+P | Developer performance overlay |

## How it works

| Layer | Choice |
|---|---|
| Desktop shell | [Tauri 2](https://tauri.app) (Rust) with WebView2. Small installer, native window. |
| UI | React 19, TypeScript (strict), Tailwind CSS 4, Zustand stores |
| Globe | three.js through React Three Fiber, with custom GLSL shaders (no helper libraries) |
| Data | Hand-entered, cited 2026 calendar; Jolpica-F1 for standings and results |

The Earth is fixed in world space and the camera orbits it. The sun direction is
computed from the date (equation of time included) and refreshed every minute. Camera
motion is frame-rate independent, so it feels the same at 60 Hz and 144 Hz. Rendering
pauses completely when the window is minimised. Without ambient animation it renders
only on input.

Details, measurements and trade-offs are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
src/
  app/       Panels: countdown pill, standings, results, news, circuit card, settings
  globe/     Canvas, Earth/cloud/atmosphere shaders, markers, camera rig
  geo/       Pure math: lat/lon, subsolar point, home location from the time zone
  domain/    Calendar and schedule models
  data/      Circuits, 2026 calendar, Jolpica client
  state/     Zustand stores (calendar clock, F1 data cache, settings, layout)
  widgets/   Draggable panel frame and layout model
src-tauri/   Rust shell
scripts/     Texture pipeline and performance measurement
```

## Data and honesty

- **Calendar:** the 23 rounds of the 2026 season (venues and weekend dates only) were
  entered by hand from [formula1.com](https://www.formula1.com/en/racing/2026) and
  cross-checked with Wikipedia. Each source is cited in
  [`src/data/calendar2026.ts`](src/data/calendar2026.ts). Nothing is scraped.
- **Circuits:** each circuit's coordinates come from its Wikipedia article. The tests
  cross-check them against OpenStreetMap and check each time zone against the IANA
  database.
- **Standings and results:** fetched from the Jolpica-F1 API (CC BY-NC-SA 4.0,
  non-commercial) and credited in the panels. A result is shown only if the returned
  race falls on that round's weekend in the calendar.
- **News is live.** The five latest headlines from Autosport's public F1 RSS feed, refreshed every
  10 minutes and cached; each links to its article. A headline naming a venue drives the globe.
- Championship names are plain text. There are no logos or team branding.

## Build from source

Requirements (Windows 11): Node.js 24+, Rust (stable, via rustup), Visual Studio Build
Tools with "Desktop development with C++", and the WebView2 Runtime.

```powershell
npm install
```

```powershell
npm run tauri dev
```

```powershell
npm run tauri build
```

If `cargo` is not found, add Rust to PATH for the session:
`$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"`. The textures are already
generated in `public/textures/`. `npm run assets` rebuilds them from `raw-assets/`.

### Checks

```powershell
npm run typecheck; npm run lint; npm test; npm run build
```

222 tests cover:
- the circuit and calendar data, including OpenStreetMap and time-zone cross-checks
- circuit-local weekend windows across DST
- sun position (equinoxes, solstices, equation of time)
- camera orbit behaviour
- marker picking
- the standings and results parsers and cache
- settings and layout persistence

### Measuring performance

```powershell
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333"; npm run tauri dev
```

With the window in front and the overlay on (Ctrl+Shift+P), run each of these:

```powershell
node scripts/measure-perf.mjs 9333 10
```

```powershell
powershell -ExecutionPolicy Bypass -File scripts/measure-process.ps1 -Seconds 10
```

Measured on a laptop iGPU (AMD Radeon, release build, Medium quality):

| | Default | Half frame rate |
|---|---|---|
| Frame rate (144 Hz screen) | 144 fps, p99 7.4 ms | 72 fps, p99 14.5 ms |
| GPU 3D engine | ~40% | ~20% |
| CPU (one core) | ~49% | ~28% |

Minimised, the app uses about 0.1% GPU. More numbers, and the manual test checklist, are
in [docs/VALIDATION.md](docs/VALIDATION.md).

## Status and roadmap

| | Milestone | |
|---|---|---|
| M1–M3 | Tauri + React shell, real-time Earth, circuits with picking and fly-to | done |
| M4–M5 | Countdown, schedule model, movable panels, settings | done |
| M6 | Validation and release-build performance | done |
| M7 | Keyboard panel moves, news drives the globe, half frame rate | done |
| M8 | Official 2026 F1 calendar | done |
| M9 | Standings, race results, cancelled/relocated venues | done |
| Next | Session times (needs a licensed data source), MotoGP calendar, 2027 calendar | open |

Known limitations:
- There are no session times yet, so the countdown runs to 00:00 circuit time on the
  first day of the weekend.
- Standings and results update after a race is published, not during it. Sprint
  results are not listed.
- The Jolpica data is non-commercial. A commercial release would need another source.
- Home location is country level, taken from the Windows time zone.
- Clouds are procedural, not real weather.
- WebView2 uses the integrated GPU on hybrid laptops.
- Rendering pauses only when the window is minimised, not when it is covered.
- Mixed-DPI multi-monitor setups are not tested yet.

## Credits

- Earth imagery: NASA Earth Observatory, Blue Marble Next Generation and Black Marble
  2016. Public domain. NASA does not endorse this project.
- Standings and race results: [Jolpica-F1](https://github.com/jolpica/jolpica-f1),
  CC BY-NC-SA 4.0.
- Circuit coordinates: Wikipedia, cross-checked against
  [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap
  contributors). Calendar dates: formula1.com.

Formula 1, F1 and related marks belong to their owners. They are used here only to
name the championship.

## License

The code is released under the [MIT License](LICENSE). The MIT License covers the
code only:
- The NASA imagery in `raw-assets/` and `public/textures/` is public domain.
- The standings and results that the app downloads from Jolpica-F1 at runtime stay
  under CC BY-NC-SA 4.0.
