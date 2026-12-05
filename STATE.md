# STATE — RaceOrbit prototype

## Approved by user
- NASA textures (Blue Marble NG 2004; Black Marble 2016), public domain.
- M1+M2 (2026-11-27: no continuous spin; globe glides to the featured event), M3, M4, M5 approved.
- M6, M7 (half refresh: 72 fps, GPU 40% -> 20%), M8, M9 approved 2026-11-28. Details: ARCHITECTURE, VALIDATION.
- M1–M9 complete; M10 in progress. Marker strobe approved 2026-11-30.

## Decisions
- Earth fixed in world space, camera orbits; real subsolar point, refreshed every 60 s. Custom shaders, no drei, 5 draw calls.
- TS 6.0.3 (typescript-eslint not on TS 7). Settings: zustand persist, localStorage `raceorbit.settings` v2.
- Minimise via Tauri isMinimized. Rust not on PATH in agent shells: /c/Users/mrinm/.cargo/bin.
- Home = selected circuit ?? featured (current/next calendar round) ?? user's country (OS time zone, offline).
- setFeatured only while an event/post is shown, then cleared (holdFeatured is a hold stack).
- Data: plain-text names, no logos, no scraping; hand-entered cited calendar dates OK; demo/fictional data labelled.
- M8: F1 only (no MotoGP); calendar2026.ts, 23 rounds; TimingPanel unmounted. Browser checks: vite-preview :1431.

## M9 — dropped venues, standings, results (approved 2026-11-28)
- Live fetch + local cache from Jolpica-F1 (api.jolpi.ca, CC BY-NC-SA 4.0: non-commercial, credit shown),
  for standings (drivers + constructors) and top-10 results only. Jeddah cancelled, Sakhir relocated (grey crosses).
- Files: data/jolpica.ts, state/f1DataStore.ts (`raceorbit.f1data`, 10 min staleness), app/{Standings,Results}Panel.
- Results shown only if Jolpica's race date is on our round's weekend (+1 UTC day); else 'mismatch'.
- Licence conflicts with the commercial roadmap; scripted Node requests to Jolpica get HTTP 403/429.

## Marker strobe (approved 2026-11-30)
- Featured round's circuit strobes green (weekend under way) / purple (next); steady if animation off or
  reduced motion. globe/CircuitMarkers.tsx + shaders.ts. src-tauri/target rebuilt 2026-11-30 22:27.

## GitHub README (2026-11-30, awaiting approval)
- README rewritten for GitHub: pitch, demo GIF, features, controls, stack, data/honesty, build, perf, roadmap.
- docs/media/raceorbit-demo.gif (8.0 MB, 900x563, ~8 fps, loops): release app, clock fixed at 2 Dec 11:00 UTC
  for daylight; Abu Dhabi (purple) -> open Spa news post -> glide -> close -> back. Frames checked by subagent.
- Manual test checklist moved from README to the end of docs/VALIDATION.md.
- MIT LICENSE added (holder: "The RaceOrbit authors"); package.json license MIT. No git repo yet.

## Live news feed (2026-12-01, awaiting approval)
- Autosport F1 RSS (autosport.com/rss/f1/news/), 5 newest by pubDate. F1.com feed has no dates; Motorsport.com
  repeats Autosport. demoNews.ts removed. data/news.ts (regex RSS parser, headline -> circuit word map),
  state/newsStore.ts (`raceorbit.news`, 10 min staleness). Tauri: plugin-http (fetch, scoped to autosport.com)
  + plugin-opener (article links). Browser: Vite proxy /feeds/autosport (dev + preview).
- Verified: tests/tsc/lint, cargo check, vite-preview shows 5 live headlines; Abu Dhabi headline -> Yas Marina.
- Release rebuilt 2026-12-01 (plugins need Tauri 2.13: crate 2.12.7->2.13.0, @tauri-apps/api+cli -> 2.13.0).
  Release app checked over WebView2 CDP: 5 headlines via plugin-http, cache saved, opener opened the article.

- PR iam-mkd/RaceOrbit#1 (branch feat/live-news). CodeRabbit fixes (uncommitted): url required; links kept only
  if https on www.autosport.com; empty feed = failure (cache kept); poll every 60 s behind the 10 min guard;
  Vite proxy serves text/plain + nosniff + CSP sandbox. Desktop app not rebuilt since (JS-only changes).

## M10 — RaceOrbit live wallpaper, own Windows host (revised plan approved 2026-12-02)
- Goal: one click in our app ("Live wallpaper") puts the globe behind the desktop icons; no third-party tool.
  Lively dropped 2026-12-02 (separate install, GPL). Plan file:
  ~/.claude/plans/nifty-floating-ocean-of-5118f1a9-d238-4d2a-975a-a6116af2bd71.md. Branch feat/m10-wallpaper.
- Done when: fresh NSIS install, one click -> globe behind icons; back after sign-in and sleep; Wi-Fi off shows
  cached results + standings; rendering pauses when covered.
- Decisions: wallpaper = globe + countdown + last winner/podium + top-3 drivers/constructors (no news/tables);
  Windows 11, primary monitor only; hand-entered cited 2027 calendar; Jolpica NC licence out of scope.
- Steps: 0 desktop-layer spike (Rust, classic WorkerW vs 24H2 Progman layout; this PC is build 26300)
  -> 1 rollover -> 2 wallpaper.html view -> 3 Rust host (window, commands, config json, reattach, occlusion
  events) -> 4 Settings toggle, tray, autostart --wallpaper, NSIS -> 5 laptop checks + GPU; low-power preset
  only if visible GPU > ~10% or covered > ~2%.
- Step 0 spike works 2026-12-02 (uncommitted): src-tauri/src/wallpaper/{mod,desktop}.rs, windows 0.62 crate,
  `raceorbit.exe --wallpaper` (debug, vite :1420). Build 26300 took the Raised (24H2) path: child of Progman,
  below SHELLDLL_DefView. Screenshot (subagent): globe fills 1920x1080 behind icons, taskbar fine, no frame.
  User checked 2026-12-02: icon clicks, desktop right-click, Win+D, Explorer restart all fine. 150% DPI
  not checked. Wallpaper Engine is installed on this PC: may conflict if running.
- Step 2 done (session "m10-step-2-raceorbit-wal", uncommitted): wallpaper.html + src/wallpaper/*, vite
  multi-page; 279 tests pass (3 reruns). Host now loads wallpaper.html.
  Behind icons (subagent screenshot): 3 cards top-right, icons clear, no overlay/news/frame.
- Step 3 done 2026-12-02 (steps 0+2+3 committed 3cc1f93, pushed to origin): async commands wallpaper_enable/disable (sync ones deadlock on
  window build), wallpaper_status, wallpaper_desktop_visible; wallpaper.json {enabled} in app config dir,
  read at startup; 1 s watcher thread: re-attach if parent gone / monitor resized, covered = foreground
  maximised or full screen on primary -> 'wallpaper-visibility' event; useAppVisible honours it in the
  wallpaper window; capabilities/wallpaper.json (core:default). Verified over WebView2 CDP (port 9222):
  enable/disable + config, maximised main window -> covered, restored -> visible. clippy not installed
  (cargo check only). GPU drop when covered not measured yet (step 5).
- PR iam-mkd/RaceOrbit#2 (opened by user). CodeRabbit round 1 fixed in 4fbb5bf (pushed, 7 threads replied):
  covered = any visible uncloaked window maximised/covering primary (not just focused); destroy window
  on failed attach; watcher exits when its HWND is gone; bounds recorded after attach succeeds; initial
  visibility reply ignored after an event; superseded season reply dropped; footer counts result failures;
  shared cache: mergeF1Data on hydrate + rehydrate on 'storage' events (verified events cross webviews).
  Live "visible" case untestable while Genshin Impact runs full screen (correctly reported as covered).
- CodeRabbit round 2 fixed in 9ad1747 (pushed, 3 threads replied): watcher bound to a run number under a
- Review round 3: failure kept for an unchanged reloaded cache (compare fetchedAt/season, not identity); sync reads, merges and writes in one synchronous step.
  Mutex (HWND reuse safe), retries until attach fully succeeds; enable/disable main-window only, serialised,
  enable saves->opens (reverts), disable closes->saves; cache merge clears stale failure flags and
  syncF1DataFromStorage saves the union back (no rewrite when identical). Verified live over CDP.
- Step 1 done 2026-12-02, approved, committed 702683c (pushed): data/calendar2027.ts (24 rounds, formula1.com +
  Wikipedia + Madring release; Las Vegas Thu–Sat), new circuits portimao + istanbul-park (OSM-checked),
  data/calendars.ts F1_SEASONS; domain displaySeason/dataSeason (previous season's data until the next
  opener ends); calendarStore {seasons, focus, season, rounds=data season}; f1DataStore keyed "season-round",
  standings carry season, persist v2 migrates v1 as 2026. Markers/CircuitCard use the display season's
  dropped list. Verified: 270 tests, tsc, lint, vite-preview (live cache saved as v2, "2026 · After R22").
  Rollover covered by unit tests at fixed clocks only, not seen on screen.

## M11 — Race Explorer, first slice (2026-12-05, awaiting review)
- Plan: docs/SUITE-MILESTONES.md; UI follows the draft docs/raceorbit-suite-design.html "for now" (user:
  redesign later). User chose: Home = the live globe + widgets inside the new shell (not the draft's static hero).
- Shell (App.tsx): sidebar Home / Race Explorer / Settings, toolbar with WallpaperControl (invokes
  wallpaper_status/enable/disable; browser shows "desktop app only"). Globe paused (frameloop never) off Home.
  WidgetFrame positions are now relative to the globe area (offsetParent), not the window.
- Data: scripts/build-race-fixture.mjs <session_key> <round> pulls OpenF1 (session 11428) -> src/data/races/2026-22-race.json
  (20 KB, schemaVersion 2: deleted laps from race control); data/races/index.ts lazy-loads via import.meta.glob. Grid from starting_grid of
  the qualifying session. Classification cross-checked with Jolpica top 10 in the app (times match).
- domain/race.ts + tests: fastest lap, comparable laps (no lap 1, pit in/out, VSC/SC, missing), paired median
  gap (<5 laps = insufficient), pace table, stop compound change, observed windows = middle half of each
  round of stops, timeline. Results widget: "Explore race" when a fixture exists.
- Views: explorer/{RaceExplorer,Overview,Pace,Strategy}.tsx. 295 tests, tsc, lint pass.
- Left for M11: second race (different SC/stop pattern), provider adapter + local cache + offline reopen,
  same-opponent gaps around stops, keyboard/min-size pass, release-app check.

## Race Replay dashboard (milestone plan approved 2026-12-05, not started)
- Goal: dark HUD dashboard like the user's reference image (tower, track map, telemetry, battles, weather, radio).
- Decisions: replays of finished races only (OpenF1 historical). Live sessions / live timing are OUT OF SCOPE for
  the whole project (user 2026-12-05; maybe a paid tier much later). Real data only:
  no thermals/tyre pressure/steering, swapped for car_data traces, tyre age, sectors; 4th Race Explorer view "Replay".
- Milestones R0 (finish M11) -> R1 data + replay clock -> R2 shell/HUD -> R3 track map -> R4 tower/header/battles
  -> R5 telemetry + sectors -> R6 weather + radio -> R7 perf/release. Plan file:
  ~/.claude/plans/so-i-m-planning-to-snazzy-umbrella-of-14fe7259-10b2-4627-a443-702c66302c02.md
- Open: renumber SUITE-MILESTONES (replay as M12, absorbing M13 telemetry?); radio audio rights.
- R0 in progress 2026-12-05 (uncommitted): src/data/openf1.ts = shared adapter (app + script via Node type
  stripping; race-control parsers moved in from scripts/*.mjs), session matched by the calendar weekend window;
  fixture schema v3 adds laps[].starts (s after session start). state/raceStore.ts `raceorbit.races` v1 =
  downloads kept offline, failure keeps last copy; Explorer: auto-download, Refresh, Try again; Explore race on
  any finished round. domain stopGaps (cars ahead/behind at end of lap L-1 vs L+2). Tauri http + Vite proxy /openf1.
- OpenF1 answers 401 to everyone while any live F1 session runs (seen 2026-12-05 ~10:00 UTC): 'busy' status.
  Qatar fixture still v2 until OpenF1 reopens -> rebuild, then pick + build the second race.
- User 2026-12-05: replays for Qatar and every finished 2026 race (not Abu Dhabi, still running). All races come
  from the on-demand download; only Qatar (+ a 2nd test race) is bundled. Fixture v3 also has laps[].sectors.
- Replay built (uncommitted, unverified on screen): domain/replay.ts (stateAt queries, tests), data/openf1Replay.ts
  (location per car, position, intervals, weather, team_radio; car_data per followed car on demand), data/replayCache.ts
  (IndexedDB `raceorbit-replays`), state/replayStore.ts (data + clock), explorer/replay/{Replay,TrackMap,Panels,
  Telemetry}.tsx, "Replay" tab. Tauri CSP media-src livetiming.formula1.com for radio clips.
- Season check: OPENF1_LIVE=1 npx vitest run src/data/races/season.live.test.ts (skipped otherwise).
- Browser check with synthetic TEST data injected into localStorage/IndexedDB (removed afterwards), vite :1420:
  play 4x, seek, SC/pit/chequered states, sectors, weather, battles, ] focus, Strategy stop gaps; 960x600 = 2 cols,
  no horizontal overflow; no console errors from the app. Lint clean; only Qatar-v2 tests fail (2 files).
- User 2026-12-05: circuit map = the actual track only, drawn from the OpenF1 location stream of that race
  (TrackMap circuitOutline: a real clean lap's positions); no hand-drawn or generic shapes, for every race.
- Real data 2026-12-05 18:15 IST: Qatar rebuilt (v3, 57 KB); Mexico City R19 bundled (VSC, 2 SC, red flag; top 10,
  gaps, 5 DNFs, fastest lap HAM 1:19.268 L50 match Jolpica). Season check: all 21 finished rounds OK (not Abu Dhabi).
- Fixed: 2026 race_control red flag = Other "RED FLAG - RACE SUSPENDED", restart = SessionStatus "SESSION STARTED"
  (+ "OVERTAKE ENABLED" after a standing restart); Monza RED 3-6, Monaco RED 68-71. 429: Retry-After or 5..60 s backoff.
- Real Qatar replay in browser: first download 235 s (26 requests, ~8 s each server-side), 3.7 MB in IndexedDB +
  ~226 KB per car's telemetry; outline = ANT lap 37 (322 pts, closes within 0.1%), all 22 cars within 1.1% of it;
  subagent screenshot: Lusail-like closed circuit, dots on line. Header name wraps; tower drops team text (tooltip).
- Committed 371a635 (feature) + fix commit. OpenF1 is fetched directly by the webview everywhere (it sends ACAO *
  and gzip; CSP connect-src api.openf1.org); NOT the Tauri http plugin (IPC chunked bodies took >60 s per car ->
  "Failed to fetch"); Vite /openf1 proxy and http scope removed. Release app (NSIS 4.55 MB) checked over CDP :9222:
  US GP (not bundled) downloaded 50 s, replay 141 s, lap 41 tower + telemetry OK, radio clip played (media-src OK).
- .impeccable/config.json (design-hook ignore for RaceExplorer tab underline) left uncommitted.
- 2026-12-05 19:00 IST: OpenF1 locked again (Abu Dhabi quali); its 401 has no CORS header -> webview sees
  "Failed to fetch". Now kind 'unreachable' naming the live-session lock (70cf130, pushed). Release exe NOT rebuilt
  with this message yet (build interrupted by user). User re-tests after ~20:30 IST; no PR opened (user won't merge).
- Possible follow-ups: faster first download; skipping a red-flag stoppage during playback (30+ min idle).

## Open items (not scheduled)
- Candidates: session times (needs licensed data), MotoGP calendar, 2027 calendar, sprint results.
- Not run (needs a person or hardware): drag/zoom feel, resize flicker, mixed-DPI multi-monitor,
  seeing the globe glide to a news circuit on screen.
- Still open: dGPU vs iGPU; low-power ambient preset (e.g. on battery).
