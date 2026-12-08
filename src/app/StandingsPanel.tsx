import { useState } from 'react';
import { useF1Data } from '../state/f1DataStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';
import { DataFooter } from './DataFooter';
import { RankList } from './RankList';

const TABS = [
  { key: 'drivers', label: 'Drivers' },
  { key: 'constructors', label: 'Constructors' },
] as const;

/** Championship standings as of the latest counted round. */
export function StandingsPanel() {
  const standings = useF1Data((s) => s.standings);
  const failed = useF1Data((s) => s.standingsFailed);
  const compact = useLayout((s) => s.widgets.standings.compact);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('drivers');

  return (
    <WidgetFrame
      id="standings"
      title="Standings"
      meta={standings ? `${standings.season} · After R${standings.round}` : undefined}
      anchorClassName="relative"
      className="w-[300px] px-4 py-3"
    >
      <div className="mt-2 flex gap-3 text-[12px]" role="tablist" aria-label="Championship">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className="relative pb-1.5 pt-0.5 font-semibold text-ink-muted transition-colors duration-150 ease-out-strong hover:text-ink aria-selected:text-ink"
          >
            {t.label}
            {tab === t.key && <span aria-hidden className="kerb-x absolute inset-x-0 bottom-0 h-[3px]" />}
          </button>
        ))}
      </div>
      {standings ? (
        <RankList
          key={tab}
          label={`${tab === 'drivers' ? 'Drivers' : 'Constructors'} standings`}
          compact={compact}
          items={standings[tab].map((r) => ({
            position: r.position,
            name: r.name,
            detail: r.team,
            value: r.points,
            share: Number(r.points) / Math.max(1, Number(standings[tab][0]?.points ?? 0)),
          }))}
        />
      ) : (
        <p className="mt-2 text-[12.5px] text-ink-muted">{failed ? 'Standings unavailable. Retrying later.' : 'Loading…'}</p>
      )}
      <DataFooter fetchedAt={standings?.fetchedAt} failed={failed} />
    </WidgetFrame>
  );
}
