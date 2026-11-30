import { TIMEZONE_LOCATIONS } from './timezones.generated';

export interface UserLocation {
  lat: number;
  lon: number;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
  source: 'timezone' | 'locale';
}

function regionOf(locale: string): string | null {
  try {
    return new Intl.Locale(locale).maximize().region ?? null;
  } catch {
    return null;
  }
}

/**
 * Approximate home location of this PC, resolved entirely offline from the
 * OS time zone (falls back to the locale's region). Country-level by design:
 * no geolocation permission, no network, nothing stored or sent anywhere.
 * Coordinates are the time zone's principal city (e.g. Kolkata for India).
 */
export function locateFromSystem(
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
  locale: string = typeof navigator !== 'undefined' ? navigator.language : 'en-US',
): UserLocation | null {
  const byZone = TIMEZONE_LOCATIONS[timeZone];
  if (byZone) return { countryCode: byZone[0], lat: byZone[1], lon: byZone[2], source: 'timezone' };

  // e.g. "UTC" or an unusual zone: use the first zone listed for the locale's country.
  const region = regionOf(locale);
  if (region) {
    for (const [cc, lat, lon] of Object.values(TIMEZONE_LOCATIONS)) {
      if (cc === region) return { countryCode: cc, lat, lon, source: 'locale' };
    }
  }
  return null;
}
