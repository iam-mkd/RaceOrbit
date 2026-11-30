# RaceOrbit — M6 validation (2026-11-27)

Build: release (`npm run tauri build`), served from `tauri.localhost`, unless noted.
Machine: see ARCHITECTURE §1. One 1920×1080 display at 144 Hz, DPR 1. WebView2 used the
**AMD iGPU** (`ANGLE (AMD Radeon(TM) Graphics, D3D11)`), not the RTX 3050 Ti.
Method: CDP over `--remote-debugging-port=9333`, Win32 `ShowWindow`/`SetWindowPos` for window
states, Windows perf counters, and one frame captured over CDP and described by a subagent.
"Agent" = checked by script. "Not run" = needs a person at the screen.

## GPU / performance
| Check | Result | Evidence |
|---|---|---|
| Stable fps at refresh on Medium; p99 < 2× mean | **pass** | 144.0 fps, mean 6.94 ms, p99 7.5 ms, 0 long frames (10 s) |
| GPU line names the adapter | **pass** | AMD iGPU (hybrid laptop default) |
| Low ↔ Medium ↔ High: no crash, no leaks | **pass** | 6 switches (preview build): draws 5, tex 3, geo 5, prog 5 after each |
| Minimise: GPU drops to ~0 | **pass** | frameloop `never`; CPU 3.9 % of a core, GPU 3D 0.1 % |
| Restore: continues without a jump | **pass** | 143.9 fps, p99 7.6 ms, 0 long frames in the 5 s after restore |
| No per-frame React re-renders | **pass** | 0 React commits in 10 s at 144 fps (DevTools hook injected) |

## Startup
| Check | Result | Evidence |
|---|---|---|
| No white flash | **pass** | window `#05070a`; html/main background rgb(5,7,10) from first paint |
| Globe fades in within ~2 s | **pass** | cold launch → globe ready ≤ 1.5 s (fade done ~2.7 s); warm reload ready at 165 ms |
| Missing high textures → readable error | **pass** | `/textures/high/*` blocked over CDP: "Earth imagery could not be loaded (Failed to load high textures)…" |

## Resizing
| Check | Result | Evidence |
|---|---|---|
| Fast edge drags: correct aspect, no stretching | **pass** | 60 resizes in ~1.5 s: canvas buffer = CSS size, aspect equal |
| … no flicker | **not run** | the sweep produced 31 long frames (p99 77 ms) while resizing; visual flicker needs eyes |
| Maximise / restore: sharp output | **pass** | 1920×1009 buffer at DPR 1 |
| Move between monitors with different scaling | **not run** | only one display attached |

## Globe navigation
| Check | Result | Evidence |
|---|---|---|
| Drag smooth, coasts, no flip at high latitudes | **not run** (feel) | covered by orbit unit tests (inertia, clamping, antimeridian) |
| Wheel zoom eases, limits both ends | **not run** (feel) | unit tests for clamping |
| Terminator matches reality | **pass** | 16:35 UTC: subsolar 21.2° S, 71.9° W; London −5.8° (just after sunset), New York +28°; frame shows Europe dark, Sahara lit |
| City lights only on the night side | **pass** | captured frame: lights over Europe/Levant, none on the lit Sahara |

## Widgets
| Check | Result | Evidence |
|---|---|---|
| Drag to edges stops 8 px inside; shrink window moves it back | **pass** | 8/8 px both corners; re-clamped after 1024×768 → 800×560 |
| One store write per drag | **pass** | 1 `raceorbit.layout` write per drag |
| Hide, compact, opacity survive restart; Reset layout | **pass** | survived reload; Reset restored all four defaults |
| Hiding the countdown keeps where the globe rests | **pass** (code) | featured location is held in `App`, not in the pill |
| Default layout does not overlap | **fixed** (was FAIL) | pill and timing panel overlapped below ~1190 px width (125 px at the 960 px minimum). Timing is now anchored under the pill (`top-17`): 15 px below the pill and 12 px above news at 944×561; no overlaps at 1100×700 or 1440×900 (vite preview) |
| Wordmark vs pill at narrow widths | **fixed** (was FAIL) | the header ran 11 px into the Spa pill at 944 px. The pill is now capped at `100vw − 464px` and the session text truncates (full name in `title`). At 944 px all 8 circuit names keep ≥ 17 px clear and the countdown stays visible. Interlagos is untruncated at 1100 and 1440 px |

## Other findings
- The dev overlay's `frameloop` label can still show `never` after restore while frames run at 144 fps (`PerfSampler` reads R3F's store). Dev tooling only.
- The README checklist said `geo` returns to 4. It is 5 since the M3 markers (fixed).

## Release rebuild (2026-11-28)
Rebuilt with `npm run tauri build` after the two layout fixes (tsc, eslint, 108 tests clean).
Installer 3.4 MB, exe 5.3 MB (unchanged). Checked in the release exe over CDP (default layout,
Spa featured): at 944×561 pill → timing 14 px, timing → news 12 px, wordmark → pill 17 px with
the circuit name truncated; at 1100×700 and 1440×900 no overlaps and the name is not truncated.

## M7 (2026-11-28)
tsc, eslint, 113 tests, vite build clean; release rebuilt (installer 3.40 MiB).
| Check | Result | Evidence |
|---|---|---|
| Half frame rate halves idle rendering | **pass** | release, Medium, 1440×900, rAF 144.5 Hz: off 144 fps p99 7.4 ms; on 72 fps p99 14.5 ms, 0 long frames |
| Half frame rate cost | **pass** | `measure-process.ps1` 10 s: GPU 3D 39.7% → 20.5%, CPU 49% → 28% of one core |
| Overlay frameloop label after restore | **pass** | release, `ShowWindow` minimise then restore: label `always` (was stuck at `never`); `demand ½` with half rate |
| Keyboard widget move | **pass** | vite preview: focused News header, ←←, Shift+↑ → moved −20/−50 px and saved to `raceorbit.layout` |
| News post features its circuit | **pass** (DOM + unit) | vite preview: Suzuka headline `aria-pressed=true`, "On the globe · Suzuka Circuit"; hold-stack tests cover hand-back to the session |
| Globe glide to a news circuit, seen on screen | not run | needs a person (the browser pane was hidden) |

## M8 — official 2026 F1 calendar (2026-11-28)
Sources: formula1.com/en/racing/2026 (23 rounds, weekend dates) and the Wikipedia 2026 season page
(circuits, race dates): all 23 dates agree. Saudi Arabia cancelled; Bahrain run at Sepang (R16).
Circuits: 16 added, coordinates from each Wikipedia article, OSM cross-check within 1 km (Madring
1.6 km, Hermanos Rodríguez 1.03 km: large venues); each time zone's zone.tab country = the circuit's.
tsc, eslint, 202 tests, vite build clean; release rebuilt (installer 3.40 MiB).
| Check | Result | Evidence |
|---|---|---|
| Pill during a weekend | **pass** | release, 28 Nov 11:49 UTC: "This weekend · F1 · R22 Qatar Grand Prix · Lusail · 27–29 Nov · ends in 1d 09h 10m" (= 24:00 on 29 Nov, Lusail time) |
| Pill before the next weekend | **pass** | release, clock shifted to 1 Dec 12:00 UTC: "Next · R23 Abu Dhabi Grand Prix · 4–6 Dec · in 2d 07h 59m" |
| Season over | **pass** | release, clock shifted to 7 Dec: "F1 2026 · Season complete"; the store test covers featuring nothing after the last round |
| Globe rests on the featured round | **pass** | vite preview: clicking the canvas centre opened the Lusail card ("F1 2026 · Round 22 · Qatar Grand Prix · 27–29 Nov") |
| Pill vs wordmark at 944×561 | **pass** | pill 232–712 px, wordmark ends at 215 px (17 px gap), event name truncated |

## M9 review fix — results round guard (2026-11-28)
`parseResults` now checks the returned race's date against our calendar round's weekend (start date to
the day after the end date, since Jolpica dates are UTC and Las Vegas races late on Saturday local time).
A different race gives status `mismatch` and shows no results. Offline check with Jolpica's real 2026 race
dates (from `api.jolpi.ca/ergast/f1/2026.json`): 23/23 rounds accepted, 22/22 one-round-shifted results
rejected. tsc, eslint, 222 tests, vite build clean. Release rebuilt (installer 3.41 MiB): over CDP the Results panel
showed real top-10s for R21 Las Vegas (dated the next UTC day), R16 Sepang and R1; no false mismatch.

## Manual checklist (moved from the README, 2026-11-30)

Results of earlier runs are recorded above.

GPU / performance
- [ ] Overlay shows a stable fps at your display refresh on Medium; p99 under 2× mean
- [ ] Overlay GPU line: note which GPU WebView2 uses (on hybrid laptops it is usually the iGPU)
- [ ] Switching Low ↔ Medium ↔ High: no crash; `tex` returns to 3 and `geo` to 5 after each switch (no leaks)
- [ ] Minimise the window: Task Manager GPU for msedgewebview2 drops to ~0
- [ ] Restore the window: animation continues without a jump

Startup
- [ ] No white flash; the globe fades in within ~2 s
- [ ] Rename `public/textures/high` and start the app: a readable error appears, not a blank screen

Resizing
- [ ] Drag the window edges quickly: no stretching, no flicker, aspect stays correct
- [ ] Maximise / restore / move between monitors with different scaling: sharp output

Globe navigation
- [ ] Drag is smooth; release coasts and stops; nothing flips at high latitudes
- [ ] Wheel zoom eases in and out, with limits at both ends
- [ ] The terminator matches reality (for example, check that it is night in Tokyo when it is ~22:00 there)
- [ ] City lights are visible only on the night side

Widgets
- [ ] Drag each widget to every edge: it stops 8 px inside the window; shrink the window: it moves back inside
- [ ] Hide, compact and opacity survive a restart; Reset layout puts everything back
- [ ] Hiding the countdown does not change where the globe rests
