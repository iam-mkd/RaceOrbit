# Contributing to RaceOrbit

Thanks for helping. RaceOrbit is a small, non-commercial Windows app, so the rules below
are short. They exist to keep the app light, honest about its data, and pleasant to use.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Report a bug:** open an issue with the bug template. Include your Windows version,
  the RaceOrbit version (from the installer name), what you did, and what you saw.
- **Suggest a feature:** open an issue with the feature template *before* writing code,
  so we can agree on the approach first.
- **Fix something:** issues labelled `good first issue` are a good start. Comment on the
  issue so nobody else picks it up at the same time.
- **Security problems:** don't open a public issue. See [SECURITY.md](SECURITY.md).

## Set up

You need Windows 11, Node.js 24+, Rust stable (via [rustup](https://rustup.rs)),
Visual Studio Build Tools with "Desktop development with C++", and the WebView2 Runtime
(already on Windows 11).

```powershell
git clone https://github.com/iam-mkd/RaceOrbit.git
```

```powershell
cd RaceOrbit; npm install
```

```powershell
npm run tauri dev
```

Most UI work can be done in a browser: `npm run dev` serves the app at
http://localhost:1420 (the wallpaper window is at `/wallpaper.html`). Native parts (the
live wallpaper, window visibility) need `npm run tauri dev`.

Where things live:

| Folder | What's in it |
|---|---|
| `src/app/` | Home screen panels, rail, settings |
| `src/globe/` | three.js globe, shaders, markers, camera |
| `src/explorer/` | Race Explorer: Overview, Pace, Strategy, Replay |
| `src/domain/` | Pure logic: calendar, race maths, replay maths (no React, no I/O) |
| `src/data/` | Data sources, parsers, caches, bundled race fixtures |
| `src/state/` | Zustand stores |
| `src/widgets/` | Draggable panel frame and layout model |
| `src/wallpaper/` | The live wallpaper window |
| `src-tauri/` | Rust shell: windows, wallpaper host |
| `scripts/` | Asset, fixture, replay-pack and performance scripts |

More depth: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the design system in
[DESIGN.md](DESIGN.md).

## Before you open a pull request

Run the same checks CI runs. All four must pass:

```powershell
npm run typecheck; npm run lint; npm test; npm run build
```

If you touched `src-tauri/`, also run:

```powershell
cargo check --manifest-path src-tauri/Cargo.toml
```

## Pull requests

1. **Branch from `main`** and name it by kind: `feat/race-picker`, `fix/replay-pause`,
   `docs/readme-install`.
2. **One change per PR.** A bug fix doesn't carry a refactor; a feature doesn't carry
   unrelated restyling. Small PRs get reviewed fast.
3. **Write a clear description:** what changed, why, and how you checked it. Link the
   issue (`Fixes #12`).
4. **Show UI changes.** Add a before and after screenshot, at 1440×900 and at the
   smallest window size, 960×600.
5. **Keep it green.** CI must pass. If a check fails for a reason outside your change,
   say so in the PR.
6. **Respond to review** by pushing new commits; don't force-push over a review in
   progress. The maintainer squash-merges.

### Commit messages

- Subject in the imperative, up to about 70 characters, no full stop:
  `Pause the replay when the window is minimised`.
- A body when the reason isn't obvious: what was wrong, and why this is the fix.
- One logical change per commit.

## Coding principles

**Simple and surgical**
- Change only what the task needs. Don't reformat or "improve" nearby code in the same PR.
- No speculative options, abstractions or flags. Add them when a second real use appears.
- Remove code your change makes unused. Leave other dead code alone and mention it instead.
- Match the style of the file you're in.

**TypeScript and React**
- TypeScript is strict. No `any`, no `@ts-ignore`, no non-null `!` without a comment saying why it holds.
- Logic that can be pure goes in `src/domain/` with unit tests (Vitest). Components stay thin.
- State lives in Zustand stores in `src/state/`. Read only the slice you need, so panels
  don't re-render on unrelated changes.
- Never render remote text as HTML (`dangerouslySetInnerHTML`, `innerHTML`). Links that
  open outside the app must be checked against an allowlist.

**It runs all day, so it must be light**
- Every `setInterval`, `setTimeout`, event listener, `ResizeObserver` and store
  subscription is cleaned up in the effect's return.
- Render and draw loops stop when nothing changes and when the window is minimised or
  hidden (use `useAppVisible()`). The globe renders on demand.
- Dispose three.js geometries, materials and textures you create.
- Network requests have a timeout (`AbortSignal.timeout`) and back off on failure.
- For performance-sensitive changes, include numbers: `scripts/measure-perf.mjs` and
  `scripts/measure-process.ps1` (see the README).

**Rust shell**
- Keep it thin: windows and OS integration only. No logic that could live in TypeScript.
- No `unwrap()` on fallible OS calls. Commands check the calling window and take no paths
  or URLs from the web side.
- New Tauri permissions need a reason in the PR. Scope them as tightly as possible.

**Design**
- Follow [DESIGN.md](DESIGN.md): the Floodlit tokens in `src/styles/index.css`, Bahnschrift,
  sentence case, no text smaller than 12 px, kerb stripes only to mark the current thing.
- Everything works with the keyboard and shows a visible focus ring.
- Respect reduced motion and the 960×600 minimum window.

## Data rules

These are firm, because the app is non-commercial and must stay honest:

- **No live timing or live session data.** RaceOrbit shows schedules, results and replays
  of finished races only.
- **No scraping.** Data comes from documented public APIs or is entered by hand with a
  cited source.
- **No Formula 1 or FIA logos or marks** beyond plain-text names.
- **Licences travel with data.** Standings and results from Jolpica-F1 are CC BY-NC-SA 4.0
  (non-commercial). New sources must allow this use and be credited in the README and in
  Settings.

## Tests

- Add or update tests for any change to `src/domain/`, `src/data/` parsers or stores.
- A bug fix comes with a test that failed before the fix, where that's practical.
- Tests must not touch the network. Live checks go behind an environment flag, like
  `src/data/races/season.live.test.ts`.

## Releases (maintainers)

1. Bump the version in `package.json` and `src-tauri/tauri.conf.json` (they must match).
2. Merge to `main`, then tag: `git tag v0.2.0` and `git push origin v0.2.0`.
3. The Release workflow builds the installer and creates a draft release. Check it,
   edit the notes, and publish.
