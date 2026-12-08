/** Source credit (required by the data licence) and how old the shown data is. */
export function DataFooter({ fetchedAt, failed }: { fetchedAt: number | undefined; failed: boolean }) {
  const when =
    fetchedAt === undefined
      ? null
      : new Date(fetchedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <p className="mt-1.5 text-[12px] leading-snug text-ink-faint">
      {failed && when && <span className="block text-accent">Update failed · showing saved data</span>}
      Jolpica-F1 · CC BY-NC-SA 4.0{when && ` · ${when}`}
    </p>
  );
}
