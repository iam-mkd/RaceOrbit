# Replay Moments — short design (approved 2026-12-08)

**Why:** give a first-time user something interesting to do the moment a replay opens, and make the
existing data easier to explore. Qualifying comparisons, older seasons and exports wait on beta feedback.

**Approaches considered**
- **Derive from the bundled race fixture (chosen):** pure function in `domain/`, unit-tested, ready
  before the replay download finishes.
- Derive from downloaded position traces: needs the download first; pit shuffles make it noisy.
- Make the Overview timeline clickable: least UI, but users must find the Overview first.

**Moments** (race order, at most 8):
- Fastest lap: seek to the start of that lap, follow its driver.
- First pit cycle: first driver to make a first stop inside the first pit window, follow them.
- Restart (each SC / VSC / red flag): a few seconds before the leader crosses the line at the end of
  the neutralised period, follow the leader.
- Lead change: leader at the line changes on lap L >= 2, not because the old leader pitted (pit lap or
  pit-out lap); follow the new leader. At most 3, latest kept.
- Trim when over 8: drop the earliest restarts first.

**UI:** a row of chips under the play bar plus ticks on the scrubber. Click = setTime + setFocus +
pause. Telemetry already follows the focused driver.

**Non-goals:** user-made or shared moments, qualifying, exports. SmartScreen / signing parked.
