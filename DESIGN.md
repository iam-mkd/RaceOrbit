---
name: RaceOrbit
description: A motorsport companion where the 3D Earth is the interface, lit like a night race.
colors:
  asphalt-void: "#15171a"
  asphalt-rail: "#0e1013"
  asphalt-panel: "#1c1f23"
  asphalt-raised: "#24282d"
  seam: "rgb(237 239 242 / 0.09)"
  seam-strong: "rgb(237 239 242 / 0.16)"
  painted-ink: "#edeff2"
  ink-muted: "#a9afb8"
  ink-faint: "#858c96"
  kerb-red: "#e2231a"
  kerb-red-light: "#ff6b5e"
  flag-green: "#22b35e"
  flag-yellow: "#ffd21f"
  sodium-amber: "#ffb547"
  session-purple: "#c58aff"
  tyre-soft: "#ef4a3c"
  tyre-medium: "#f2c230"
  tyre-hard: "#bfc5cd"
  tyre-inter: "#2fae5e"
  tyre-wet: "#2f7fe0"
typography:
  numeral:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Display, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.25
    fontFeature: "'tnum' 1"
    fontVariation: "'wdth' 87.5"
  headline:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Display, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.25
  stat:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Text, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
    fontVariation: "'wdth' 87.5"
  title:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Text, sans-serif"
    fontSize: "17px"
    fontWeight: 600
  panel-title:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Text, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  body:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Text, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    fontFeature: "'tnum' 1"
  label:
    fontFamily: "Bahnschrift, DIN Alternate, Segoe UI Variable Text, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0em"
rounded:
  pit: "6px"
  md: "6px"
  lg: "8px"
  panel: "10px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gap: "16px"
  lg: "20px"
components:
  panel:
    backgroundColor: "{colors.asphalt-panel}"
    textColor: "{colors.painted-ink}"
    rounded: "{rounded.panel}"
    padding: "12px"
  rail-item:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 4px"
  rail-item-current:
    backgroundColor: "{colors.asphalt-panel}"
    textColor: "{colors.painted-ink}"
  season-chip:
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  icon-button:
    textColor: "{colors.ink-faint}"
    rounded: "{rounded.md}"
    size: "24px"
  icon-button-hover:
    backgroundColor: "{colors.asphalt-raised}"
    textColor: "{colors.painted-ink}"
  select:
    backgroundColor: "{colors.asphalt-raised}"
    textColor: "{colors.painted-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "6px 10px"
  segment:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    padding: "2px 8px"
  segment-on:
    backgroundColor: "{colors.asphalt-panel}"
    textColor: "{colors.painted-ink}"
  pit-marker:
    backgroundColor: "{colors.asphalt-void}"
    textColor: "{colors.painted-ink}"
    rounded: "{rounded.pit}"
    width: "23px"
    height: "26px"
  pit-marker-selected:
    backgroundColor: "{colors.asphalt-void}"
    textColor: "{colors.flag-yellow}"
---

# Design System: RaceOrbit

## Overview

**Creative North Star: "Floodlit"**

A night race under the lights. The app is the circuit after dark: asphalt grounds, painted-line ink, kerbs, and one floodlight that falls on what you chose. Everything else stays in the dark so the globe, the next round and the followed driver carry the screen. It refuses the category default of a grey dashboard with a single neon accent.

Density is that of a timing screen: compact 12-13px rows, tabular figures everywhere, hairline seams instead of boxes inside boxes. Colour is spent on meaning only (flags, tyres, session best), never on decoration. The UI is dark by decision and the globe is the centre of Home.

**Key Characteristics:**
- Asphalt graphite grounds in three steps (rail, void, panel) plus a raised step for hover.
- One typeface, Bahnschrift (Windows' DIN, the lettering of trackside signs), condensed bold for big numerals.
- Kerb red/white stripes mark where you are; the floodlight marks what you chose.
- Flag colours keep their racing meaning: green live/gain, yellow focus/selection, sodium amber neutralised, purple session best.
- Quick, small motion (150-250ms ease-out-strong), no page-load choreography, reduced motion honoured.

## Colors

Asphalt and painted lines, with racing's own signal colours used strictly for what they mean on track.

### Primary
- **Kerb Red** (kerb-red): kerb stripes, red-flag ticks on the replay timeline, and the next-round marker on the globe (steady glow plus pulse and blip ring). Replaced the earlier purple marker.
- **Kerb Red, Light Cut** (kerb-red-light): the readable red for text and error states on asphalt.

### Secondary
- **Flag Green** (flag-green): live markers on the globe, positive deltas, personal bests.
- **Flag Yellow** (flag-yellow): the focus ring (2px outline, 2px offset) and the selected pit stop. Nothing else.
- **Sodium Amber** (sodium-amber): neutralised running only (SC, VSC, restarts on the timeline and in Moments).

### Tertiary
- **Session Purple** (session-purple): best of the session, F1 timing's own convention. Explained in the Replay legend.
- **Tyre compounds** (tyre-soft, tyre-medium, tyre-hard, tyre-inter, tyre-wet): Strategy stints and tyre chips; always paired with the compound letter, never colour alone. Chart series A uses painted ink; team colours come from data.

### Neutral
- **Asphalt Void** (asphalt-void): app ground, Home work area, pit-marker fill.
- **Asphalt Rail** (asphalt-rail): the 84px side rail, the darkest step.
- **Asphalt Panel** (asphalt-panel): panels, widgets (widgets mix it with transparency by user setting), current rail item.
- **Asphalt Raised** (asphalt-raised): hover fills, select fields, scrollbar thumb.
- **Seam / Seam Strong** (seam, seam-strong): hairline borders; strong for chips and selects.
- **Painted Ink / Muted / Faint**: primary text, secondary text, meta and idle icons.

### Named Rules
**The Flag Meaning Rule.** Purple only for session best; sodium amber only for neutralised running; yellow only for focus and the selected pit stop; green for live and gains. A signal colour used decoratively is a bug.

**The Kerb Rule.** Kerb stripes appear only as markers of where you are or what is selected: current rail item, active tab, followed driver's row, the wordmark's underline. Never as dividers, borders or decoration.

## Typography

**Display Font:** Bahnschrift (with DIN Alternate, Segoe UI Variable Display)
**Body Font:** Bahnschrift (with DIN Alternate, Segoe UI Variable Text)
**Label/Mono Font:** Bahnschrift as well; the `font-mono` role is Bahnschrift with tabular figures, not a monospace face.

**Character:** One signage face at every size. Tabular figures are set on the root so timing columns align; big numbers go condensed bold (font-stretch 87.5%) like a timing board.

### Hierarchy
- **Numeral** (700, 34px, condensed 87.5%): countdown clock, followed driver's position in Replay. Telemetry speed uses 30px semibold; the wallpaper countdown 22px bold condensed.
- **Headline** (600, 30px): Race Explorer race name.
- **Stat** (700, 22px, condensed 87.5%): Overview headline facts (winner, fastest lap, margin).
- **Title** (600, 17px): toolbar page title.
- **Panel title** (600, 13px): panel and widget headers.
- **Body** (400, 13px): rows, tables, selects.
- **Label** (400, 12px; 13px for list rows): meta, rail labels (condensed 87.5%), chips, legends. Sentence case, no tracking.

### Named Rules
**The 12px Floor Rule.** No text below 12px anywhere.

**The No Eyebrow Rule.** No uppercase tracked labels or kicker lines above headings. Headings speak for themselves.

## Layout

A fixed shell: 84px side rail (Home, Races, Replay, Settings; icon over label) beside a column of a 56px toolbar (page title, season chip, Live wallpaper switch) and the work area. Home is a floodlit stage: the globe centred over an asphalt sky (a soft blue-grey radial at 50% 45%) with a faint light pool under it, no stars; two widget columns (left: Next race, Headlines; right: Last race, Drivers' championship) inset 20px with 16px gaps, draggable and remembered per user. Below 1280px wide they merge into one scrolling column on the left and the globe, sky and light pool centre in the space beside it. The live wallpaper keeps black space with stars and a compact stack (globe, countdown, podium, top-3).

Race Explorer reads as a race report: race headline, kerb-tabbed views (Overview, Pace, Strategy, Replay), then a grid of panels. Panel headers are 12px x 8px, bodies 12px. Rhythm runs on 4px: 4, 8, 12, 14, 20.

## Elevation & Depth

Depth is mostly tonal (rail darker than void, panels lighter) with one soft offset shadow under panels and widgets. Light, not shadow, does the emphasis: the floodlight is a radial wash from above with a 1px top highlight.

### Shadow Vocabulary
- **Panel** (`box-shadow: 0 1px 0 0 rgb(237 239 242 / 0.04) inset, 0 14px 30px -18px rgb(0 0 0 / 0.8)`): every panel and widget.
- **Flood edge** (`box-shadow: inset 0 1px 0 rgb(245 248 255 / 0.1)`): the top edge of a floodlit item.

### Named Rules
**The One Light Rule.** The floodlight falls only on the selection: the current rail item, the on segment, the open headline, the followed driver's row, the selected Strategy driver, the countdown. Never on hover, never on two siblings at once.

## Shapes

Softly squared: 10px panels, 8px rail items and selects, 6px rows and icon buttons, 6px pit markers (24px square; markers a lap or two apart split left and right of their laps), full pills for chips and the collapsed widget. Borders are 1px seams; the selected pit marker steps to a 2px yellow border. Kerb stripes are hard-edged: 7px blocks horizontally, 4px vertically.

## Components

### Buttons
- **Shape:** icon buttons 24px square, gently rounded (6px); rail items 8px.
- **Icons:** lucide only, 14px in widgets (stroke 2), 18px in the rail (stroke 1.75). No glyph icons; the × character appears only as a speed multiplier.
- **Hover / Press:** raise to asphalt-raised with ink text over 150ms ease-out-strong; press scales to 0.97 (0.94 for small icon buttons and pit markers).

### Chips
- **Season chip:** pill, strong seam border, 13px muted text ("Next: 2026 · Round N of 23").
- **Moments:** 6px chip on panel ground with a coloured dot (driver colour, or sodium amber for restarts); clicking jumps the replay.

### Cards / Containers
- **Corner Style:** 10px.
- **Background:** asphalt panel; widgets apply user opacity via `color-mix` with transparent.
- **Shadow Strategy:** panel shadow (see Elevation).
- **Border:** 1px seam; header separated by a seam.
- **Internal Padding:** 12px; widget headers are drag handles with a 13px semibold title and 12px faint meta.

### Inputs / Fields
- **Select:** asphalt raised, strong seam, 8px radius, 13px ink, min-width 150px.
- **Segmented toggles** (Settings quality, Replay speed): bare text segments; the on segment gets the floodlight, the flood edge and a panel fill.
- **Checkbox** (`.checkbox`): 16px, 4px radius, ink-faint outline on void; checked fills with ink and shows a void tick. No native checkboxes.
- **Focus:** 2px flag-yellow outline, 2px offset, everywhere.

### Navigation
- **Rail:** icon over 12px condensed label, muted at rest; current item is floodlit on asphalt panel with a 3px kerb stripe at its foot.
- **Tabs** (Explorer views, Standings): text tabs with a kerb stripe under the active one.

### Floodlight (signature)
`useFloodlight(key)` renders one lamp per list: the radial flood plus flood edge, 6px radius, positioned on the row marked `data-lit`, sliding to the next choice over 240ms ease-out-strong (transform, height, opacity) instead of switching. Under reduced motion it jumps. Used on the Overview classification and the Replay tower for the followed driver, one followed driver shared across Overview and Replay; that row also carries a vertical kerb stub.

### Pit marker (Strategy)
24x24px, 6px radius, muted border on void, 12px bold lap number. Stops a lap or two apart sit left and right of their laps so neither hides. Selected: 2px flag-yellow border and yellow text, lifted above neighbours.

### Globe markers
Circuit sprites in the shader: live in flag green, the next round in kerb red with a steady glow behind the marker plus a pulse and expanding blip ring.

## Do's and Don'ts

### Do:
- **Do** keep the UI dark and the globe at the centre of Home.
- **Do** use Bahnschrift with tabular figures everywhere; condensed bold (font-stretch 87.5%) for big numerals.
- **Do** keep motion at 150-250ms with ease-out-strong (`cubic-bezier(0.23, 1, 0.32, 1)`), press scale 0.97 (0.94 small icon buttons); the globe fade-in (1200ms ease-out-quint) is the only long transition.
- **Do** pair every tyre or team colour with a letter, number or name.
- **Do** use team logos where useful.

### Don't:
- **Don't** use the F1 or FIA logos or marks, anywhere.
- **Don't** set text below 12px or use uppercase tracked eyebrow labels.
- **Don't** use glyph icons; lucide only, and × only as a speed multiplier.
- **Don't** put kerb stripes anywhere but on the current place or the selection.
- **Don't** floodlight anything but the selection.
- **Don't** use purple except for session best, sodium amber except for neutralised running, or yellow except for focus and the selected pit stop.
- **Don't** add stars to Home's asphalt sky; stars belong to the live wallpaper's black space.

## Decisions and Open Items

Type scale (unslop pass, 2026-12-08): 12 / 13 / 15 / 17 / 22 / 30 / 34 px only; spacing on the 4px grid.


Decisions confirmed by the user (2026-12-08): team logos allowed, never F1/FIA logos; dark UI with the globe central; next-round marker in kerb red (replaces purple); Home uses an asphalt sky without stars while the live wallpaper keeps black space and stars; Home widgets in two draggable columns; one followed driver shared across Overview and Replay.

Open, not yet fixed:

- The README demo GIF still shows the old purple next-round marker.
- `src/app/TimingPanel.tsx` (not imported anywhere) still sets 11.5px text; remove or lift to 12px if revived.
