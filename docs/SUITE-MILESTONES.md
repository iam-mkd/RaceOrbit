# RaceOrbit Suite Milestones

**Draft for review · 5 December 2026**

RaceOrbit is a Windows companion for exploring Formula One after the chequered flag. The wallpaper surfaces the next race and the latest published results and standings. The desktop app takes a fan from a race result to the laps and pit stops that shaped it. The first suite release should make that journey work for an entire Grand Prix race.

## Starting point

M10 is the existing native wallpaper baseline. The app already has a wallpaper view and Windows host, a globe, a season calendar, standings and a race results widget. The user reports that the executable applies the wallpaper. Keep the wallpaper entry point in the main app and extend the existing results widget with an **Explore race** action for the selected weekend.

## Release sequence

| Milestone | What ships | Acceptance criteria |
| --- | --- | --- |
| **M11 · Race Explorer** | Main suite navigation, wallpaper control, and a completed-race workspace with Overview, Pace and Strategy views. Start with the Qatar GP race session and one race with a materially different safety-car or pit-stop pattern. | Open the selected race directly from results. Show the full classification with DNF and DSQ states, fastest valid race lap, an all-driver pace table, a two-driver lap comparison, and tyre stints and stops for the full field. Reopen a downloaded race offline. Verify a classification, fastest lap, and representative stops against source records. |
| **M12 · Weekend and season archive** | Season and event browsing, session selection, practice and qualifying analysis, sprint results when applicable, and standings progression. | Distinguish race, sprint and qualifying in navigation and in saved data. Seasons survive rollover. Unpublished or incomplete sessions explain which views are available. |
| **M13 · Telemetry and deeper analysis** | On-demand speed, throttle and braking traces, sector comparison and position or gap evolution. Add CSV export where permitted. | Compare two selected laps on a documented alignment basis, preserve missing samples, and keep the wallpaper responsive during downloads. |
| **M14 · Public suite release** | A signed Windows installer, update path, documented data coverage, and diagnostics for wallpaper and downloads. | Fresh install, upgrade, uninstall and offline restart pass on supported Windows configurations. Secure display, caching and export rights for the data included in the release. |

## M11 workflow

1. **Home** shows the familiar globe and latest completed race. **Apply live wallpaper** uses the existing native host. **Explore race** opens the selected event in the main window.
2. **Overview** shows full classification, grid-to-finish changes when available, fastest valid lap, and a short race-control timeline. Each headline insight leads to the related data view.
3. **Pace** lists all drivers and plots up to two at a time. Start with elapsed lap times, a fastest-lap ranking and a median pace based on the overlap of comparable laps. Show the lap count and exclusions alongside the summary. Where available, support all laps, green-flag laps and comparable-lap filters.
4. **Strategy** aligns each driver’s tyre compounds, stint boundaries and stops on the same lap axis. Selecting a stop opens its details, including the compound change, stationary time and pit-lane time where available. Display the observed stop window and use same-opponent gaps when comparing before and after a stop.

## Data and engineering decisions

- **Use the existing Tauri app and wallpaper host.** Load analysis views and data on demand in the main window. Keep the wallpaper on its compact summary and existing visibility controls.
- **Use a provider adapter and a local race cache.** Match by season, event and session, with an explicit mapping to provider IDs and circuit IDs. Cache datasets by provider and session, with schema version, coverage and fetch time. Refresh a session without discarding the last valid copy on failure. Fetch detailed telemetry only when the user opens it.
- **Prototype with authorized historical data.** OpenF1 documents session results, starting grid, lap times, stints, stops, intervals and race-control events. Its public historical tier is presented for personal use. Verify the intended display and caching rights before sharing a data-bearing build. RaceOrbit’s existing Jolpica integration also has non-commercial terms. [OpenF1 API](https://openf1.org/docs/) · [OpenF1 access](https://openf1.org/) · [RaceOrbit data notes](../STATE.md#-m9--dropped-venues-standings-results-approved-2026-11-28)
- **Define each derived metric.** Fastest valid lap is a single-lap result. Comparable pace uses matched lap ranges and excludes missing or invalid timings, pit-in and pit-out laps, opening laps and neutralized laps when identifiable. Label compound differences and show **Insufficient comparable laps** when the sample is too small. Display observed gap changes as measurements. Estimating an optimal stop or attributing a gain to a strategy requires a separate model.
- **Test against recorded races.** Cover missing laps, unknown compounds, a retirement, a penalty or corrected classification, a neutralized stint and a cache refresh failure. For the UI, test keyboard navigation, scrolling a full field, and dashboard use at the app’s minimum window size.

## Design review

The [clickable UI draft](raceorbit-suite-design.html) shows Home, Race Overview, Pace and Strategy. It uses illustrative data and a simulated wallpaper control. The first review should decide whether Home or the last race is the default landing view and whether the comparison starts with the winner and runner-up or remembers the user's previous drivers. The draft starts on Home and preselects the first two illustrative finishers.

**First implementation slice** — Add **Explore race** to the existing results panel and load a validated Qatar race from a local fixture into Overview. Follow with Pace and Strategy once the session identity and field coverage are verified.
