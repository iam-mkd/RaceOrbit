const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Countdown text: "2d 04h 13m" when a day or more remains, otherwise "04:13:09".
 * Rounds up to the next second, so it reads 00:00:01 until the moment itself.
 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${pad(h)}h ${pad(m)}m`;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
