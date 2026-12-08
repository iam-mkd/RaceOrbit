# RaceOrbit

**The Formula 1 season on a living 3D Earth, for Windows.**

RaceOrbit puts every race where it happens. The globe is lit by the real sun, rests on the
next race weekend, and counts down to it. Open any finished race to see the result, the
pace, the tyre strategy, and a full replay of the cars on track.

<p align="center">
  <a href="https://github.com/iam-mkd/RaceOrbit/releases/latest"><b>⬇ Download for Windows</b></a>
  &nbsp;·&nbsp; <a href="#install">How to install</a>
  &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contribute</a>
</p>

![RaceOrbit: the globe rests on the next race, a news story opens, then Race Explorer shows the result, the pace chart, tyre strategy and a replay at 16× speed](docs/media/raceorbit-demo.webp)

![Windows 11](https://img.shields.io/badge/Windows-11-0078D4)
![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB)
![License: MIT](https://img.shields.io/badge/license-MIT-green)
[![CI](https://github.com/iam-mkd/RaceOrbit/actions/workflows/ci.yml/badge.svg)](https://github.com/iam-mkd/RaceOrbit/actions/workflows/ci.yml)

> RaceOrbit is a free, non-commercial fan project. It isn't affiliated with Formula 1,
> the FIA or any team.

## Install

1. Download **`RaceOrbit_x.y.z_x64-setup.exe`** from the
   [latest release](https://github.com/iam-mkd/RaceOrbit/releases/latest).
2. Run it. It installs for your user only, so it doesn't need admin rights.
3. Start RaceOrbit from the Start menu.

**"Windows protected your PC"?** The installer isn't code-signed yet, so Windows
SmartScreen warns about it. Choose **More info → Run anyway**.

Needs 64-bit Windows 11, which already has the WebView2 runtime. Windows 10 should work
(the installer downloads WebView2 if it's missing) but isn't tested yet. The installer
is under 10 MB.

**Uninstall:** Settings → Apps → Installed apps → RaceOrbit → Uninstall.

## What you can do

### Follow the season on the globe

- **The real Earth, right now.** Day and night move across the globe as they do outside,
  with city lights on the night side and drifting clouds.
- **Every circuit of the 2026 calendar** is a marker you can click. The next race strobes
  red; during a race weekend it strobes green.
- **Next race countdown**, the latest **race result**, the **drivers' and constructors'
  standings**, and the latest **F1 news**. A news story that names a circuit flies the
  globe there.
- **Make it yours.** Drag any panel by its header, make it compact, hide it, or fade it.
  RaceOrbit remembers your layout.

### Explore the 2026 races

Open **Races** in the left rail and pick a finished race of the 2026 season.

| View | What it shows |
|---|---|
| **Overview** | Winner, fastest lap, pit windows, full classification with places gained, and a race timeline |
| **Pace** | Lap times of any two drivers, with neutralised laps (Safety Car, VSC) marked |
| **Strategy** | Every driver's tyre stints and pit stops, and the gap to cars around them |
| **Replay** | The race on a track map: running order, intervals, telemetry, weather, team radio and key moments to jump to |

Pick a driver in Overview and Replay follows them. Race results, pace and strategy are
built in. A replay downloads the first time you open it and is saved on your PC; the
detailed telemetry of each car downloads when you first follow that car, and team radio
plays from F1's servers, so both need a connection.

### Run it as your desktop wallpaper

Switch on **Live wallpaper** in the top bar and the globe sits behind your desktop icons.
It pauses while a window covers the desktop, and it's back the next time you start RaceOrbit.

## Controls

| Where | Input | Action |
|---|---|---|
| Globe | Drag / wheel | Spin (with inertia) / zoom |
| Globe | Click a circuit | Fly there and open its card. Esc closes it |
| Globe | Leave it for 6 s | It glides back to the next race |
| Panels | Drag the header, or Tab to it and use the arrow keys | Move the panel (Shift: bigger steps) |
| Replay | Space | Play / pause |
| Replay | ← → | Back / forward 5 s (Shift: 30 s) |
| Replay | [ ] | Follow the previous / next driver |
| Anywhere | Ctrl+, | Settings: quality, clouds, animation, frame rate, reduced motion, panels |

## Privacy and data

RaceOrbit has no account, no ads and no tracking. It connects only to fetch public data:

| Data | Source |
|---|---|
| 2026 calendar and circuits | Entered by hand from formula1.com and Wikipedia, cross-checked with OpenStreetMap |
| Standings and results | [Jolpica-F1](https://github.com/jolpica/jolpica-f1) (CC BY-NC-SA 4.0) |
| Race data and replays | [OpenF1](https://openf1.org), with replays mirrored on the project's own CDN |
| News headlines | Autosport's public F1 RSS feed (opening a story opens your browser) |

What it has already downloaded is cached on your PC, so that keeps working offline. There's no
live timing: RaceOrbit shows finished races only.

## Troubleshooting

- **The globe is black or missing.** Update your graphics driver. In Settings, try
  Quality → Low.
- **High GPU use on a laptop.** In Settings, turn on Half frame rate, or turn off ambient
  animation (the globe then draws only when you interact).
- **"Race data could not be downloaded."** The data service limits access during live
  F1 sessions on race weekends. Try again after the session ends.
- **The wallpaper stays after closing the window.** That's by design: the wallpaper keeps
  running. Open RaceOrbit and switch Live wallpaper off to stop it.

Found a bug? [Open an issue](https://github.com/iam-mkd/RaceOrbit/issues/new/choose).

## For developers

RaceOrbit is a [Tauri 2](https://tauri.app) app: a thin Rust shell around a React 19 +
TypeScript UI, with the globe drawn in three.js through React Three Fiber and custom GLSL
shaders.

**Quick start** (Node.js 24+, Rust stable, Visual Studio Build Tools with "Desktop
development with C++"):

```powershell
npm install
```

```powershell
npm run tauri dev
```

**Checks** (the same ones CI runs):

```powershell
npm run typecheck; npm run lint; npm test; npm run build
```

**Build the installer:**

```powershell
npm run tauri build
```

The textures are already in `public/textures/`; `npm run assets` rebuilds them from
`raw-assets/`.

```
src/
  app/        Home screen: rail, panels, settings
  globe/      Earth, clouds and atmosphere shaders, markers, camera
  explorer/   Race Explorer: Overview, Pace, Strategy, Replay
  domain/     Pure logic: calendar, race and replay maths
  data/       Data sources, parsers, caches, bundled 2026 race data
  state/      Zustand stores
  widgets/    Draggable panel frame and layout
  wallpaper/  The live wallpaper window
src-tauri/    Rust shell: windows, wallpaper host
scripts/      Assets, race fixtures, replay packs, performance measurement
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. It covers the
workflow, coding principles and data rules. Architecture notes are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the design system in
[DESIGN.md](DESIGN.md).

### Performance

Measured on the release build (16-thread laptop, RTX 3050 Ti + Radeon iGPU), CPU as a
share of the whole machine:

| State | CPU | Memory (app + WebView2) |
|---|---|---|
| Home, globe animating | ~4% | ~560 MB |
| Race Explorer, idle | ~0.1% | ~550 MB |
| Replay playing at 16× | ~5% | ~650 MB |
| Minimised | ~0.2% | unchanged |

Memory stays flat after repeated page switching. Rendering stops when the window is
minimised, and the replay pauses. To measure yourself, see `scripts/measure-perf.mjs`
and `scripts/measure-process.ps1`.

## Roadmap and limitations

- Next: session times (needs a licensed data source), sprint results, the 2027 calendar,
  MotoGP.
- The countdown runs to the start of the race weekend (00:00 circuit time), not to a
  session, because there are no session times yet.
- Standings and results update after a race is published, not during it.
- Home location is country-level, taken from the Windows time zone.
- Clouds are procedural, not real weather.
- The installer isn't code-signed yet.

## Credits

- Earth imagery: NASA Earth Observatory, Blue Marble Next Generation and Black Marble
  2016. Public domain. NASA doesn't endorse this project.
- Standings and race results: [Jolpica-F1](https://github.com/jolpica/jolpica-f1),
  CC BY-NC-SA 4.0.
- Race data, replays and team radio: [OpenF1](https://openf1.org).
- News: [Autosport](https://www.autosport.com) RSS headlines, linked to the original stories.
- Circuit coordinates: Wikipedia, cross-checked against
  [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap
  contributors). Calendar dates: formula1.com.

Formula 1, F1 and related marks belong to their owners and are used here only to name the
championship.

## License

The code is under the [MIT License](LICENSE). That covers the code only: the NASA imagery
is public domain, and the standings and results that the app downloads from Jolpica-F1
stay under CC BY-NC-SA 4.0.
