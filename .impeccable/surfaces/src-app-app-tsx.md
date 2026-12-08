---
version: 1
slug: "src-app-app-tsx"
primary_target: "src/app/App.tsx"
related_targets: ["src/explorer/RaceExplorer.tsx","src/wallpaper/WallpaperApp.tsx"]
---

Scope: the whole RaceOrbit desktop app (shell, Home, Race Explorer: Overview/Pace/Strategy/Replay, Settings) and the live-wallpaper view. Mode: Operate.
Audience and job: F1 fans on Windows; check the next round and standings, then sit with a finished race to understand it.
Constraints: globe stays the centre of Home; dark UI; real data only; team logos allowed, never F1/FIA marks; light on GPU.
Approved draft: docs/drafts/a-floodlit.html (user chose A, 2026-12-08).

## Direction contract
THESIS: A night race under floodlights. The app is the circuit after dark: asphalt, painted lines, kerbs, and one light that falls on what you chose. It refuses the category default of a grey dashboard with one neon accent.
OWN-WORLD: Asphalt graphite grounds (#15171a, panels #1c1f23, rail #0e1013), painted-line white ink (#edeff2), kerb red #e2231a with kerb red/white stripes only as position markers, sodium amber #ffb547 for neutralised/VSC, flag green #22b35e for live/positive, flag yellow #ffd21f for focus. Bahnschrift (DIN) for everything, tabular figures, condensed width for big numerals. Hairline seams, 10px panels, soft offset shadows.
STORY: The fan sees where the season is (globe on the next round, countdown), the last result and standings; opens a race, reads why it ended that way, and replays the moments that decided it.
FIRST VIEWPORT: Home: 84px side rail (Home, Races, Replay, Settings; the port keeps the wallpaper as the toolbar switch only, since a rail item would duplicate it) with a kerb-striped active marker; 56px toolbar with title, season chip and the Live wallpaper switch; the globe centred in the work area; widget columns left (Next race, Headlines) and right (Last race with "Explore race", Drivers' championship). Primary action: Explore race.
FORM: Floodlit, position 7 on the grounded list, seed:c298405d0e0979c3. Signature interaction: the floodlight (a radial light from above) slides to the selected row/item in 240ms ease-out; kerb stripes mark the current nav item and active tab. Motion grammar: 150-250ms ease-out, press scale 0.97, no page-load choreography, reduced motion honoured.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
