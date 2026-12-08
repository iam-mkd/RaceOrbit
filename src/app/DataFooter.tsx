/** How old the shown data is, and whether the last update failed. Sources are credited in the README. */
export function DataFooter({ fetchedAt, failed }: { fetchedAt: number | undefined; failed: boolean }) {
  const when =
    fetchedAt === undefined
      ? null
      : new Date(fetchedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (!when) return null;
  return (
    <p className="mt-1.5 text-[12px] leading-snug text-ink-faint">
      {failed && <span className="block text-accent">Update failed · showing saved data</span>}
      Updated {when}
    </p>
  );
}
