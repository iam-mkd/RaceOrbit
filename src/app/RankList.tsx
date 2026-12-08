export interface RankItem {
  position: string;
  name: string;
  /** Second, muted text after the name. */
  detail?: string | undefined;
  /** Right-aligned figure. */
  value: string;
  /** 0..1: drawn as a thin bar under the row (e.g. points as a share of the leader's). */
  share?: number;
}

/** Ranked rows in a window five rows high (three when compact); the rest scrolls. */
export function RankList({ label, items, compact }: { label: string; items: RankItem[]; compact: boolean }) {
  return (
    <ol
      aria-label={label}
      tabIndex={0}
      className={`mt-1.5 snap-y overflow-y-auto text-[12.5px] text-ink [scrollbar-width:thin] ${compact ? 'max-h-[4.5rem]' : 'max-h-[7.5rem]'}`}
    >
      {items.map((item, i) => (
        <li key={i} className="relative flex h-6 snap-start items-center gap-2 pr-1">
          <span className="w-5 shrink-0 text-right font-mono text-[12px] text-ink-faint">{item.position}</span>
          <span className="min-w-0 flex-1 truncate" title={item.detail ? `${item.name} · ${item.detail}` : item.name}>
            {item.name}
            {item.detail && <span className="text-[12px] text-ink-faint"> · {item.detail}</span>}
          </span>
          <span className="shrink-0 font-mono text-[12px] text-ink-muted">{item.value}</span>
          {item.share !== undefined && (
            <span aria-hidden className="absolute bottom-0 left-7 right-1 h-[2px] rounded-full bg-surface-raised">
              <span className="block h-full rounded-full bg-ink-faint" style={{ width: `${Math.round(item.share * 100)}%` }} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
