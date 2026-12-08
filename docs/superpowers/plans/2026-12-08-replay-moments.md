# Replay Moments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clickable moments per race that jump the replay, follow a driver and show their telemetry.

**Architecture:** `raceMoments(race)` in `src/domain/moments.ts` derives moments from the bundled
fixture (lap starts, pits, neutralised periods). `Moments` strip in `src/explorer/replay/Moments.tsx`
renders chips under the Transport bar and ticks on the scrubber; clicks drive `useReplayClock`.

**Tech Stack:** React 19, zustand, Tailwind 4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-replay-moments-design.md`

## Global Constraints
- Real data only; no hand-entered moments. At most 8 moments, at most 3 lead changes.
- Match existing chip/button styles in `Replay.tsx` (rounded-md, text-[12px], ink-muted / surface-raised).

## Review Focus
- Race with no neutralised periods and no lead change (Qatar R22): only fastest lap + pit cycle.
- Missing lap starts (null) for a driver: moment skipped, never NaN time.
- Leader pits and then regains the lead after the other leader stops: neither swap counts.
- Red-flag period: restart moment still produced.
- Times clamp into `replayRange(race)`.

---

### Task 1: `raceMoments`

**Files:** Create `src/domain/moments.ts`, `src/domain/moments.test.ts`

**Interfaces — Produces:**
```ts
export type MomentKind = 'fastest' | 'pit' | 'restart' | 'lead';
export interface RaceMoment { kind: MomentKind; lap: number; time: number; driver: number; label: string }
export function leaderAfterLap(race: RaceFixture, lap: number): number | null; // min lineCrossing
export function raceMoments(race: RaceFixture): RaceMoment[]; // sorted by time
```
Seek times: fastest = `starts[lap-1] - 3`; pit = `lineCrossing(driver, lap) - 20`; restart =
`lineCrossing(leader, endLap) - 10`; lead = `lineCrossing(newLeader, L-1) - 5`; all clamped to
`replayRange`.

- [ ] Tests over real fixtures: Qatar R22 has fastest lap {driver 12, lap 37}, one pit moment, no
  restarts; a fixture with SC periods yields one restart per period; every time finite and inside
  `replayRange`; length <= 8; lead changes <= 3 and none on a lap the old leader pitted / pit-out.
- [ ] Implement, run `npx vitest run src/domain/moments.test.ts` → PASS.

### Task 2: Moments strip + scrubber ticks

**Files:** Create `src/explorer/replay/Moments.tsx`; modify `src/explorer/replay/Replay.tsx`
(render `<Moments>` under `<Transport>`, ticks inside the scrubber wrapper next to `NeutralisedMarks`).

- [ ] Chip: icon/kind word, `L{lap}`, driver code; `aria-pressed` when focus+time match recently
  clicked. Click → `useReplayClock.setState({ time, focus: driver, playing: false })`.
- [ ] `npm run typecheck && npm run lint && npm test` → pass; browser check on vite preview :1431:
  click each chip on Qatar and a SC race, clock + followed driver + telemetry change.
- [ ] Update STATE.md; commit.
