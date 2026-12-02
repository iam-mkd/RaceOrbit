# STATE — RaceOrbit prototype

## Approved by user
- NASA textures (Blue Marble NG 2004; Black Marble 2016), public domain.
- M1+M2 (2026-11-27: no continuous spin; globe glides to the featured event), M3, M4, M5 approved.
- M6, M7 (half refresh: 72 fps, GPU 40% -> 20%), M8, M9 approved 2026-11-28. Details: ARCHITECTURE, VALIDATION.
- M1–M9 complete; no M10 defined. Marker strobe approved 2026-11-30.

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

## M10 — Windows live wallpaper beta via Lively (plan approved 2026-12-02)
- Branch feat/m10-wallpaper off main (PR iam-mkd/RaceOrbit#1 merged 2026-12-01). Plan file:
  ~/.claude/plans/nifty-floating-ocean-of-5118f1a9-d238-4d2a-975a-a6116af2bd71.md
- Done when: tester signs in, sees RaceOrbit behind desktop icons without opening the app; Wi-Fi off still
  shows last published results + standings.
- Decisions: wallpaper = globe + countdown + last winner + top-3 drivers/constructors (no news, no full tables);
  Lively web wallpaper before any native host; hand-entered cited 2027 calendar; Jolpica NC licence out of scope.
- Steps: 0 Lively spike (file:// modules/textures, CORS, localStorage, pause signal) -> 1 season rollover
  (calendars.ts, standingsSeason, results keyed season-round) -> 2 wallpaper.html entry -> 3 LivelyInfo.json
  zip -> 4 laptop checklist + GPU visible/covered; low-power preset only if visible GPU > ~10%.
- Step 0 blocked: Lively not installed on this machine (user to install from Microsoft Store/GitHub).
- Step 1 done 2026-12-02 (uncommitted, awaiting approval): data/calendar2027.ts (24 rounds, formula1.com +
  Wikipedia + Madring release; Las Vegas Thu–Sat), new circuits portimao + istanbul-park (OSM-checked),
  data/calendars.ts F1_SEASONS; domain displaySeason/dataSeason (previous season's data until the next
  opener ends); calendarStore {seasons, focus, season, rounds=data season}; f1DataStore keyed "season-round",
  standings carry season, persist v2 migrates v1 as 2026. Markers/CircuitCard use the display season's
  dropped list. Verified: 270 tests, tsc, lint, vite-preview (live cache saved as v2, "2026 · After R22").
  Rollover covered by unit tests at fixed clocks only, not seen on screen.

## Open items (not scheduled)
- Candidates: session times (needs licensed data), MotoGP calendar, 2027 calendar, sprint results.
- Not run (needs a person or hardware): drag/zoom feel, resize flicker, mixed-DPI multi-monitor,
  seeing the globe glide to a news circuit on screen.
- Still open: dGPU vs iGPU; low-power ambient preset (e.g. on battery).
