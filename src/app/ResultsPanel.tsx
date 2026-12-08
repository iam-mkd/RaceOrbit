import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { lastFinishedRound } from '../domain/calendar';
import { useCalendar } from '../state/calendarStore';
import { resultKey, useF1Data } from '../state/f1DataStore';
import { useSuite } from '../state/suiteStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';
import { DataFooter } from './DataFooter';
import { RankList } from './RankList';

const STEP_CLASS =
  'grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-muted transition-[color,background-color,transform] duration-150 ease-out-strong enabled:hover:bg-surface-raised enabled:hover:text-ink enabled:active:scale-[0.94] disabled:opacity-30 [&_svg]:size-4';

/** Top ten of each finished round; shows the latest until another is picked. */
export function ResultsPanel() {
  const rounds = useCalendar((s) => s.rounds);
  const focus = useCalendar((s) => s.focus);
  const standings = useF1Data((s) => s.standings);
  const { compact, visible } = useLayout((s) => s.widgets.results);
  // A pick holds only within its season; a new results season starts from its latest round.
  const [picked, setPicked] = useState<{ season: number; round: number } | null>(null);

  const season = rounds[0]?.season ?? 0;
  const latest = lastFinishedRound(rounds, focus, standings?.season === season ? standings.round : 0);
  const past = rounds.filter((r) => r.round <= latest);
  const round = picked?.season === season ? picked.round : latest;
  const result = useF1Data((s) => s.results[resultKey(season, round)]);
  const status = useF1Data((s) => s.resultStatus[resultKey(season, round)]);
  const calendarRound = rounds.find((r) => r.round === round);

  // standings.fetchedAt re-runs this on each refresh; the store skips fresh data.
  useEffect(() => {
    if (visible && calendarRound) void useF1Data.getState().loadResults(calendarRound);
  }, [visible, calendarRound, standings?.fetchedAt]);

  // Following the latest round again once it is picked, so new results appear.
  const pick = (n: number) => setPicked(n === latest ? null : { season, round: n });

  return (
    <WidgetFrame id="results" title="Race results" meta="Top 10" anchorClassName="relative" className="w-[300px] px-4 py-3">
      {past.length === 0 ? (
        <p className="mt-2 text-[12.5px] text-ink-muted">No race has finished yet.</p>
      ) : (
        <>
          <div className="mt-2 flex items-center gap-1">
            <button type="button" aria-label="Previous race" disabled={round <= 1} onClick={() => pick(round - 1)} className={STEP_CLASS}>
              <ChevronLeft aria-hidden />
            </button>
            <select
              aria-label="Race"
              value={round}
              onChange={(e) => pick(Number(e.target.value))}
              className="h-6 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-1 text-[12px] text-ink"
            >
              {past.map((r) => (
                <option key={r.id} value={r.round}>
                  R{r.round} · {r.name}
                </option>
              ))}
            </select>
            <button type="button" aria-label="Next race" disabled={round >= latest} onClick={() => pick(round + 1)} className={STEP_CLASS}>
              <ChevronRight aria-hidden />
            </button>
          </div>
          {result ? (
            <RankList
              key={round}
              label="Top 10 finishers"
              compact={compact}
              items={result.rows.map((r) => ({ position: r.position, name: r.name, detail: r.team, value: r.time }))}
            />
          ) : (
            <p className="mt-2 text-[12.5px] text-ink-muted">
              {status === 'unpublished'
                ? 'Results not published yet.'
                : status === 'failed'
                  ? 'Results unavailable. Retrying later.'
                  : status === 'mismatch'
                    ? 'The data source returned a different race for this round, so no results are shown.'
                    : 'Loading…'}
            </p>
          )}
          {/* Any finished round: Race Explorer uses the bundled copy or downloads it. */}
          {calendarRound && round <= latest && (
            <button
              type="button"
              onClick={() => useSuite.getState().openRace(season, round)}
              className="mt-2.5 w-full rounded-md bg-ink px-3 py-1.5 text-[13px] font-semibold text-void transition-[background-color,transform] duration-150 ease-out-strong hover:bg-white active:scale-[0.97]"
            >
              Explore race
            </button>
          )}
          <DataFooter fetchedAt={result?.fetchedAt} failed={status === 'failed'} />
        </>
      )}
    </WidgetFrame>
  );
}
