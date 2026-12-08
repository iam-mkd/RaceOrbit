# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Tauri 2 desktop app for Windows 11; the UI is React in WebView2, so it is designed as web. Also a live-wallpaper view behind the desktop icons.)

## Users
Formula One fans on a Windows PC who follow the season between race weekends and, after the chequered flag, want to understand how a race was won. They come back for the next round's countdown and the latest standings, and after a race they sit with it for a while: replaying it, comparing drivers, reading the strategy.

## Product Purpose
RaceOrbit is a motorsport companion where the 3D Earth is the interface. It puts the season where it happens (a real-time, sun-lit globe resting on the next circuit) and takes a fan from a race result to the laps, stops and moments that shaped it. Success: a fan opens a finished race and, without a browser, understands why it ended the way it did.

## Positioning
Races on a real-time globe, plus full post-race replays (timing tower, the real track map from location data, telemetry, radio, clickable moments) built from open historical data and packed so a whole race loads in seconds. Replays only: live sessions and live timing are out of scope.

## Operating Context
- Home: globe + draggable widgets (countdown, results, standings, news), arranged and remembered per user.
- Race Explorer for a finished race: Overview (classification, fastest lap, timeline), Pace (lap comparison of two drivers, pace table), Strategy (stints and stops on one lap axis), Replay (tower, track map, telemetry, battles, weather, radio, Moments).
- Live wallpaper: compact globe + countdown + last podium + top-3 standings behind the desktop icons.
- Settings: quality, animation, widget layout, wallpaper toggle.
- Used on a desktop or laptop, often for long sessions after a race; the wallpaper runs all day.

## Capabilities and Constraints
- F1 only. 2026 season (23 rounds, Jeddah cancelled, Sakhir relocated), 2027 calendar hand-entered.
- Data: OpenF1 (replays, CDN-hosted packs), Jolpica-F1 (standings, results), Autosport RSS (headlines). Non-commercial.
- Real data only: no thermals, tyre pressures or steering; missing data shown as missing, never invented.
- Circuit maps come from that race's own location stream, never hand-drawn.
- Performance budget: one WebGL canvas, few draw calls, nothing rendered while minimised or covered.
- Minimum window size and keyboard navigation must work.

## Brand Commitments
- Name: RaceOrbit. Team logos (Mercedes, Ferrari, etc.) may be used; never the F1 or FIA logos or marks. Not affiliated with Formula 1.
- Data sources credited in the UI.

## Evidence on Hand
- Real fixtures for all 23 rounds of 2026 (src/data/races/*.json) and CDN replay packs.
- NASA Blue Marble / Black Marble textures (public domain).
- No testimonials, users or metrics: never invent them.

## Product Principles
1. The Earth is the interface: place before list.
2. Show the race, then explain it: every insight leads to the data behind it.
3. Honest data: say what is missing or approximate.
4. Light on the machine: it lives on the desktop all day.
5. Replays, not live.

## Accessibility & Inclusion
Keyboard navigation everywhere, visible focus, reduced motion respected; tyre and team colours never the only carrier of meaning.
