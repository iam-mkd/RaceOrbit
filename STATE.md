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
- (replaced 2026-12-08 by raceorbit-demo.webp) docs/media/raceorbit-demo.gif (8.0 MB, 900x563, ~8 fps, loops): release app, clock fixed at 2 Dec 11:00 UTC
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

## Race Replay dashboard (plan approved 2026-12-05; R0-R7 built, PR #4 open, user won't merge)
- Goal: dark HUD dashboard like the user's reference image (tower, track map, telemetry, battles, weather, radio).
- Decisions: replays of finished races only (OpenF1 historical). Live sessions / live timing are OUT OF SCOPE for
  the whole project (user 2026-12-05; maybe a paid tier much later). Real data only: no thermals/tyre
  pressure/steering, swapped for car_data traces, tyre age, sectors; 4th Race Explorer view "Replay".
- Plan file: ~/.claude/plans/so-i-m-planning-to-snazzy-umbrella-of-14fe7259-10b2-4627-a443-702c66302c02.md
- Open: renumber SUITE-MILESTONES (replay as M12, absorbing M13 telemetry?); radio audio rights.
- Replays for every finished 2026 race (not Abu Dhabi). Bundled: R1–R22 (fixture v3, laps[].starts/sectors;
  R1–18/20/21 added 2026-12-06, uncommitted, 1.3 MB total, lazy-loaded); Abu Dhabi R23 to add once finished
  (OpenF1 session 11436). OpenF1 lists cancelled Sakhir 11261 / Jeddah 11269: skipped. Winners not yet
  cross-checked with Jolpica (scripted requests 403). Location/telemetry still download on demand.
- Circuit map = the actual track only, from that race's OpenF1 location stream (a clean lap); never hand-drawn.
- Code: data/openf1.ts (adapter, shared with scripts/build-race-fixture.mjs), data/openf1Replay.ts, data/replayCache.ts
  (IndexedDB `raceorbit-replays`), domain/replay.ts, state/replayStore.ts, explorer/replay/*.
- OpenF1: 401 without CORS to everyone during any live F1 session -> webview "Failed to fetch" -> kind
  'unreachable' naming the lock. 429: Retry-After or 5..60 s backoff. Don't poll during sessions; user says when open.
- Fetched directly by the webview (ACAO *, CSP connect-src api.openf1.org); NOT the Tauri http plugin (IPC
  chunking >60 s per car). 2026 red flag = Other "RED FLAG - RACE SUSPENDED", restart = "SESSION STARTED".
- Verified: season check all 21 rounds (OPENF1_LIVE=1 npx vitest run src/data/races/season.live.test.ts);
  Qatar replay in browser; release app over CDP :9222 (US GP download 50 s, replay 141 s, radio played).
- Code review (8 findings) fixed 2026-12-05: sectors, telemetry retry/debounce, lap-1 retirements, import cycle,
  shared request pacing, refresh keeps replay position. Release exe NOT rebuilt since 70cf130 (user decides).
- .impeccable/config.json (design-hook ignore) left uncommitted.
- `tauri build` 2026-12-06: exe builds; NSIS bundling fails ("timeout: global", GitHub ~100 KB/s) and Defender
  flags nsis_tauri_utils v0.6.1 zip as Trojan:Win32/Suschil!rfn. NSIS 3.13 extracted by hand to
  %LOCALAPPDATA%\tauri\NSIS; plugin DLL missing. Awaiting user's call on the Defender detection.
- Possible follow-ups: faster first download; skipping a red-flag stoppage during playback (30+ min idle).
- Faster download (2026-12-06, proposed, not approved): pre-build packed replay per race, host on CDN, app
  fetches one file. FastF1 3.10 tested and ruled out: livetiming.formula1.com/static now 401 without an
  F1 TV subscription sign-in (all seasons), FastF1 mirror 404. OpenF1 stays the source.
- scripts/build-replay-pack.mjs (uncommitted): replay (+ --telemetry all cars) -> "RORP" packed file, round
  trip checked. Qatar R22: replay 60 MB JSON / 37 s from OpenF1 -> 3.9 MB packed, 1.38 MB brotli;
  telemetry 73 MB / 110 s -> 5.1 MB, 1.09 MB brotli.
- Loader (uncommitted): data/replayPack.ts (pack/unpack shared with the script; packedReplayDownloads tries
  <base>/<s>-<r>-replay.bin and -telemetry.bin, else OpenF1). Base = VITE_REPLAY_PACK_BASE; unset = OpenF1
  only (current default). Host must send Content-Encoding br; Tauri CSP connect-src needs the host added.
  361 tests, tsc, lint pass. Browser check (temp /replays + .env.packed, port 1432): Qatar replay +
  telemetry from the 2 files, 0 OpenF1 API requests, playback runs.
- CDN (user set up 2026-12-06): R2 bucket raceorbit-replays at https://replays.mrinmoydas.dev (CORS ok for
  tauri.localhost, verified). GitHub secrets R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY, vars R2_BUCKET,
  REPLAY_BASE_URL. Uncommitted: .github/workflows/replays.yml (Mon 12:00 UTC + manual; TEMP push trigger on
  this branch = Qatar-only test, remove before merge), scripts/publish-replays.mjs (missing fixture -> PR
  branch replays/fixture-<key>; missing replay -> build + upload .br as .bin, Content-Encoding br, 1-year
  immutable), scripts/lib/resolve-ts.mjs, .env VITE_REPLAY_PACK_BASE, CSP connect-src. Dry run ok (only
  Abu Dhabi pending, not finished). Committed 399be1d, pushed 2026-12-06.
- Qatar test run 47665771438: 1st try failed on OpenF1 live lock (401, after Abu Dhabi race); rerun ok:
  2026-22-replay.bin + -telemetry.bin in R2. CDN: Content-Encoding br, 1.38 MB, 1-year immutable, CORS
  tauri.localhost, 2nd request cf-cache-status HIT, bytes identical to local build. Dev app (:1420, cache
  cleared) loaded Qatar from the CDN (replay 2.1 s, telemetry 1.1 s), 0 OpenF1 API calls.
- Backfill run 47668580326 (6702457, 44 min): R5–R21 + R22 now on the CDN. R1–R4 failed: OpenF1 answers
  team_radio with 404 "No results found." (no radio for those races; the app's own download failed too).
  Fixed in fbe48ee (pushed): getter reads that 404 as []; workflow uploads each race as soon as it's built.
  Run 47674458345 built R1–R4: all 44 files (R1–R22 replay + telemetry) answer 200 on the CDN.
- Abu Dhabi R23 done 2026-12-07 (run 47779373760, 0fd932a): replay 1.38 MB + telemetry 1.13 MB on the CDN
  (200). Fixture PR iam-mkd/RaceOrbit#5 (session 11436; podium VER, PIA, ANT; gaps 1.672 / 2.315 s):
  user to check against the official result before merging. All 23 rounds of 2026 now on the CDN.
- 2026-12-07: temporary push trigger removed (workflow = Mon schedule + manual, runs once on main).
  R23 fixture copied into this branch too (same file as PR #5). User: OpenF1 agreed to public hosting
  (open data, non-commercial project) -> licence question closed.
- Release exe rebuilt 2026-12-07 14:00 (`tauri build --no-bundle`, installer still blocked by NSIS/Defender):
  CSP + CDN base + R1–R23 fixtures. Over CDP :9222 (R23 cache cleared): Replay fetched 2026-23-replay.bin
  (1.4 s) + telemetry (1.3 s) from the CDN, 0 OpenF1 calls, no error text.
- PR #4 was merged 2026-12-05 (before the CDN work). The CDN commits have no PR of their own; fixture PR #5
  (branched from this branch) shows them all, and CodeRabbit reviewed them there (11 findings).
- CodeRabbit round on #5, fixed (uncommitted): cron Mon 20:00 UTC (Mexico settles 18:00); CDN fetch 30 s
  timeout -> OpenF1 fallback; telemetry files carry providerSessionKey (missing = older file, accepted);
  pending fixture branch -> packs built from its copy; orphan fixture branch -> PR created. Push trigger
  finding already fixed (2b02f02). 364 tests, tsc, lint pass.
- Data findings (all verified, all copied as-is from OpenF1): R1 pit laps wrong/missing vs pitOut + stints;
  R20 car 18 stint starts 6 laps before its stop; R23 car 63 lap-1 time copied from lap 20, car 3 lap
  starts jump/duplicate, 6 cars with overlapping stints. User chose (2026-12-07): reconcile in the builder.
- Done (uncommitted), data/openf1.ts: lap 1 time dropped when lap 1 has no start; repairLapStarts (single
  off start; run stamped one lap late up to a repeated start; lone jumps kept, e.g. R12 red flag);
  reconcilePits (stop matched to a pit-out lap by lap number or nearest pit-out start <= 90 s; stops a
  pit-out lap implies added without durations; lap-0 rows dropped); alignStints (stints = stops + 1:
  start on pit-out lap, else overlaps trimmed). All 23 fixtures rebuilt (same session keys/results):
  0 pit/pit-out mismatches, 0 overlaps, 0 lap-1 copies; 5 stints left unaligned where stints != stops + 1.
  374 tests pass. Strategy view R23 checked in dev. Exe + PR #5 copy of R23 now stale (rebuild / close).
- Monaco R6: OpenF1 location stops at 14:00 UTC (race 13:00 start) -> map shows only the first part of the
  race (replay file 0.28 MB). Source gap, not our bug; telemetry is complete.
- CodeRabbit PR #6 round: lap-start run left alone when any start unknown; stops numbered lap 0 after
  pit-out correction dropped; pit lanes > 120 s (red flag) -> null; clipStints drops/clamps stints past
  a car's classified laps; CDN replay/telemetry shape-checked (typed arrays, equal lengths, weather/radio entries) else OpenF1.
  R6/7/9/10/12/13/19/21 rebuilt: 0 lap-0 stops, 0 lanes > 120 s, 0 stints past the finish. 379 tests.
  User to add localhost:4173 + :1431 to R2 CORS. 404 "No results" = empty only for team_radio; R2 keys
  only on the R2 steps (not npm ci). All 46 hosted packs checked: no empty traces. Release exe now stale (fixtures changed).
- Next: remove TEMP push trigger before merge; release exe needs
  rebuild for the CSP; Abu Dhabi R23 auto on Mon 7 Dec 12:00 UTC only once the workflow is on main.

## Race picker (2026-12-07, awaiting review, uncommitted on main)
- RaceExplorer header: "Race" select, all bundled + downloaded races, newest first, optgroup per season.
  suiteStore.pickRace switches race and keeps the current view (openRace still resets to Overview).
- Verified: tsc, lint, 380 tests; dev :1420 shows 23 options, picking Monaco on Strategy loads Monaco Strategy.

## Replay Moments (2026-12-08, design approved, built, awaiting review; branch feat/race-picker)
- Spec docs/superpowers/specs/2026-12-08-replay-moments-design.md, plan docs/superpowers/plans/2026-12-08-replay-moments.md.
- domain/moments.ts raceMoments(race) from the bundled fixture: fastest lap, first pit cycle (first car to
  make its first stop at/after the first window's start), restarts (chained periods end once; none if the
  race ends neutralised), lead changes at the line (not when the old leader pits/pit-out; latest 3); max 8,
  earliest restarts dropped first. explorer/replay/Moments.tsx: chip row under the play bar + scrubber ticks;
  click = setTime + focus + pause; Telemetry follows focus.
- Verified: 429 tests, tsc, lint; dev :1420 R23 "Lead change · PIA" -> lap 51, follows PIA, telemetry loads.
- Note: early "First pit stop" in red-flag/damage races (R5/R12 L2) is real data, left as is.
- Next after beta feedback: qualifying comparisons, older seasons or exports.

## SmartScreen / signing (2026-12-08, parked by user)
- Only fix: signed installer (SignPath Foundation free OSS / Azure Artifact Signing ~$10/mo) or Microsoft
  Store. User chose to park it. Installer build itself still blocked (NSIS plugin flagged by Defender).

## Open items (not scheduled)
- Candidates: session times (needs licensed data), MotoGP calendar, 2027 calendar, sprint results.
- Not run (needs a person or hardware): drag/zoom feel, resize flicker, mixed-DPI multi-monitor,
  seeing the globe glide to a news circuit on screen.
- Still open: dGPU vs iGPU; low-power ambient preset (e.g. on battery).

## UI redesign (2026-12-08, A chosen and ported, committed 3143c2d on feat/floodlit-ui, not pushed)
- User asked: redesign all screens (shell+Home, Race Explorer, Replay, Settings+wallpaper) as 3 static HTML
  directions in docs/drafts/ (real Qatar R22 data). Skills: taste, frontend-design, interaction-design
  (stand-in for the missing Emil Kowalski skill), impeccable. User kept: globe central, dark UI.
- PRODUCT.md written (impeccable init). User changed brand rule: team logos allowed, never F1/FIA logos.
- Impeccable roll (seed:c298405d0e0979c3, operate): A Floodlit (assigned: night-race floodlights, Bahnschrift,
  kerb stripes, sliding floodlight on selection), B Lap chart (my pick: press-box lap chart braid, Archivo,
  blue pencil), C Star atlas (challenger: navy chart, dot size = rank, night-vision red ring, graticule).
- Files: docs/drafts/shared/{data,kit,views}.js, a-floodlit.html, b-lapchart.html, c-staratlas.html, index.html.
  Serve: launch.json "drafts" (python http.server :4180), open /docs/drafts/.
- Data in drafts is real (fixture, CDN pack, app moments); standings = race points only (sprints excluded).
- Built + verified 2026-12-08 (2 subagent screenshot reviews, fixes applied: B view visibility, C track plate,
  A pace table, even y-axis, top speed 322 not 327, ANT on Hard at lap 30). Detector: cramped-padding ignored
  per draft file (.impeccable/config.json); stripes/halo left (kerb signature, legend dashes, atmosphere).
- 2026-12-08 user chose A (Floodlit). Port into React on branch feat/floodlit-ui (uncommitted):
  tokens in src/styles/index.css (kerb-x/-y, flood, flood-edge utilities), lucide-react icons, 84px rail,
  no caps/tracked labels, min 12px text, Overview facts band (no KPI tiles), useFloodlight (Floodlight.tsx).
- Decision: one followed driver shared app-wide (suiteStore.driver): picked in Overview classification,
  Replay opens on it, Replay focus writes back. Floodlight lights it in Overview + Replay tower.
- Globe next-round strobe purple -> kerb red #e2231a (user approved 2026-12-08, overrides 2026-11-30 purple; README line 38 updated,
  demo GIF caption at README line 10 still says purple: needs a new GIF). Live green -> #22b35e.
- Checks: tsc, eslint, vitest 453 pass. Floodlight move + Overview->Replay follow verified by DOM.
- 2 subagent screenshot reviews + impeccable finish review (captures in .impeccable/review/, made by headless
  Edge CDP script) applied: no eyebrow, Pace driver 2 = dashed white (amber only for neutralised), scrubber ink,
  pit marker yellow, Moments lit state, condensed bold numerals, season chip, Settings not kerb-marked.
- Wallpaper rail item dropped (toolbar switch only), recorded in the surface brief.
- User chose (2026-12-08): Home asphalt sky + light pool, no stars (GlobeCanvas ground="clear"; wallpaper keeps
  space + stars); Home widgets in two columns as drafted (left Next race panel + News, right Race results +
  Standings with share bars); still draggable: a widget with a saved pos is absolute against <main>.
- Countdown pill became the "Next race" panel (pill variant now unused in WidgetFrame).
- 3rd capture review fixed: camera fov 35->40 (smaller globe), season chip "Next: 2027 · Round 1 of 24",
  Settings panel aligned to widget inset, widget label "Next race", selected pit marker dark + yellow ring.
- Kept by choice: Race results "Top 10" (list scrolls), data footer on each data widget.
- DESIGN.md + .impeccable/design.json written (documenter). Port committed 3143c2d.
- Unslop polish (user said apply all, 2026-12-08): type scale 12/13/15/17/22/30/34, tyre letters 600,
  tower rows py-1, Strategy bars/markers 24px r6, widget gaps 16; below 1280px one widget column + globe beside.
  Then: Speed readout condensed (fits "338 km/h"), close pit markers split left/right (0 overlaps of 38),
  gap table top-aligned. Impeccable polish: custom .checkbox (Settings), News error copy matches others,
  orphan pill variant removed, DESIGN.md + sidecar synced. Uncommitted. Open: README GIF purple;
  unused TimingPanel.tsx at 11.5px.

## Pre-release review (2026-12-08; bugs 1-2 fixed, uncommitted)
- Security (branch diff + exe surface): no findings. Capabilities scoped to autosport.com, CSP script-src 'self', no HTML sinks.
- Release exe rebuilt 19:47 (`tauri build --no-bundle`). Perf run over CDP, 16 logical cores, CPU as % of all cores:
  Home 3.8% (~0.6 core), Overview 0.1%, Replay playing 5.4%, paused 0.7%, minimised 0.2%, restore resumes.
  Private memory 560 MB -> ~600 MB after 15 page cycles, flat afterwards; JS heap 6-9 MB after GC. No leak trend.
- Code review, confirmed: (1) no single-instance + window close keeps process alive with wallpaper on -> relaunch
  attaches a 2nd wallpaper; (2) replay rAF loops + playback keep running when minimised.
  Unverified minor: replay position resets on navigation; replay data never evicted; countdown role=status
  announces every second; news retries every 60 s when offline.
- Fixed 1: tauri-plugin-single-instance; 2nd launch focuses main, or rebuilds it from config if it was closed
  while the wallpaper kept the process alive (lib.rs show_main). Verified on release exe: 1 process, same PID, main back.
- Fixed 2: Replay pauses when useAppVisible() is false; TrackMap/Telemetry draw loops stop while hidden.
  Verified: playing 5.0% -> minimised 0.1%, scrubber frozen, Play resumes. tsc, eslint, 453 tests pass.
- Minor items above still open (user's call).
- Source names removed from the UI (user, 2026-12-08): panel footers read 'Updated …', race header 'Fetched …',
  'Refresh', error copy says 'race data service'. One credit line at the foot of Settings (licence); Settings
  panel now scrolls (max-h, was cut off at 960x600). Uncommitted.

## Release prep (2026-12-08, uncommitted, nothing pushed or tagged)
- .github/workflows/release.yml: on tag v*, windows-latest: npm ci, typecheck/lint/test, tag == package.json ==
  tauri.conf.json version, tauri-action builds NSIS and creates a DRAFT release (user publishes). Avoids the
  local NSIS/Defender block. ci.yml: PRs + main: web (tsc, lint, test, build) on ubuntu; cargo check --locked on windows.
- Version stays 0.1.0 (no tags exist yet) -> first release tag v0.1.0.
- Demo: docs/media/raceorbit-demo.webp (3.2 MB, 960x600, ~33 s, animated WebP; GIF was 43 MB). Release exe over
  CDP, clock shifted to 2 Dec 2026 11:00 UTC, occlusion detection off; Home -> news -> Overview (row moves) ->
  Pace -> Strategy -> Replay 16x -> Home. Frames checked by subagent: no overlay, no downloading, no source names.
  Recorder: scratchpad record.mjs (not in repo).
- README rewritten: download link, install + SmartScreen, features (globe, Race Explorer, wallpaper), controls,
  privacy/data table, troubleshooting, developers, perf (2026-12-08 numbers), roadmap, credits. Windows 11 only
  claimed (Win10 untested); no "back after sign-in" (no autostart).
- New: CONTRIBUTING.md (setup, PR rules, commits, coding principles, data rules, tests, release steps),
  CODE_OF_CONDUCT.md (Contributor Covenant 2.1 spirit; reports to @iam-mkd via GitHub profile), SECURITY.md
  (GitHub private vulnerability reporting), PR template, bug/feature issue forms.
- User to do on GitHub: enable private vulnerability reporting; add a `good first issue` label.
- PR #9 open (feat/floodlit-ui -> main), CI green, Auto-fix on. CodeRabbit 13 comments: fixed in 62cca66
  (Races opens Overview after Replay; widget drag leaves flow on first move; atmosphere alpha by glow, no dark
  ring on Home; README 2026-only + offline caveats; template links). Declined with replies: 5 on docs/drafts
  (not shipped), lib.rs single-instance hang (tested OK on release). Private vuln reporting: user to enable.
- Known data gap: OpenF1 gives compound UNKNOWN for 15/58 Qatar stints (shown as "Unknown"). docs/DEMO.md stale.

## v0.1.0 release (2026-12-08)
- PR #9 merged (1f05ea1). CI on main green; tag v0.1.0 pushed. Release workflow built
  RaceOrbit_0.1.0_x64-setup.exe (5.2 MB) into a DRAFT release. Not yet published (user's step).
- Installer tested by the user (2026-12-08). Publishing the draft is the user's step.
