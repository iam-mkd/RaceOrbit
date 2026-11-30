/** Championships a circuit hosts. Plain-text names only (no logos or marks). */
export type CircuitCategory = 'formula1' | 'motogp';

export const CATEGORY_LABEL: Record<CircuitCategory, string> = {
  formula1: 'Formula 1',
  motogp: 'MotoGP',
};

export interface Circuit {
  /** Stable slug, e.g. "silverstone". */
  id: string;
  name: string;
  /** Town and region, for display. */
  locality: string;
  country: string;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  /** IANA time zone of the venue; calendar dates are local to it. */
  timeZone: string;
  /** Degrees, north positive. */
  lat: number;
  /** Degrees, east positive. */
  lon: number;
  /** Championships with a round scheduled here for 2026, including dropped ones. */
  categories: readonly CircuitCategory[];
  /** Where the coordinates come from (the cited source). */
  source: string;
}
