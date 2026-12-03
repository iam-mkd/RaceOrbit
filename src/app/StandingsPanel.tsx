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
      anchorClassName="right-7 top-[4.5rem]"
      className="w-[300px] px-4 py-3"
    >
      <div className="mt-2 flex gap-1 text-[12px]" role="tablist" aria-label="Championship">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-md px-2 py-0.5 ${tab === t.key ? 'bg-ink/15 text-ink' : 'text-ink-faint hover:bg-ink/5 hover:text-ink-muted'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {standings ? (
        <RankList
          key={tab}
          label={`${tab === 'drivers' ? 'Drivers' : 'Constructors'} standings`}
          compact={compact}
          items={standings[tab].map((r) => ({ position: r.position, name: r.name, detail: r.team, value: r.points }))}
        />
      ) : (
        <p className="mt-2 text-[12.5px] text-ink-muted">{failed ? 'Standings unavailable. Retrying later.' : 'Loading…'}</p>
      )}
      <DataFooter fetchedAt={standings?.fetchedAt} failed={failed} />
    </WidgetFrame>
  );
}
