## What and why

<!-- What does this change, and why? Link the issue: Fixes #123 -->

## How I checked it

<!-- Tests added or run, manual steps, numbers for performance changes. -->

## Screenshots

<!-- UI changes only: before and after, at 1440×900 and at 960×600. -->

## Checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass
- [ ] `cargo check --manifest-path src-tauri/Cargo.toml` passes (if `src-tauri/` changed)
- [ ] One change only; no unrelated refactors or restyling
- [ ] Timers, listeners and render loops are cleaned up and pause when the window is hidden
- [ ] Follows [DESIGN.md](../DESIGN.md) (tokens, no text under 12 px, keyboard and focus)
- [ ] Follows the data rules in [CONTRIBUTING.md](../CONTRIBUTING.md#data-rules) (no live data, no scraping, no F1/FIA logos)
- [ ] Docs updated if behaviour changed (README, docs/)
