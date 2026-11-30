import { describe, expect, it } from 'vitest';
import { TIMEZONE_LOCATIONS } from './timezones.generated';
import { locateFromSystem } from './userLocation';

describe('locateFromSystem', () => {
  it('resolves India from the legacy name Windows/ICU reports (Asia/Calcutta)', () => {
    const loc = locateFromSystem('Asia/Calcutta', 'en-IN');
    expect(loc?.countryCode).toBe('IN');
    expect(loc?.source).toBe('timezone');
    expect(loc?.lat).toBeCloseTo(22.53, 1);
    expect(loc?.lon).toBeCloseTo(88.37, 1);
  });

  it('resolves current and legacy names alike', () => {
    expect(locateFromSystem('Asia/Kolkata')?.countryCode).toBe('IN');
    expect(locateFromSystem('Europe/Kyiv')?.countryCode).toBe('UA');
    expect(locateFromSystem('Europe/Kiev')?.countryCode).toBe('UA');
    expect(locateFromSystem('America/Buenos_Aires')?.countryCode).toBe('AR');
    expect(locateFromSystem('America/New_York')?.countryCode).toBe('US');
    expect(locateFromSystem('Asia/Tokyo')?.countryCode).toBe('JP');
    expect(locateFromSystem('Australia/Sydney')?.countryCode).toBe('AU');
  });

  it('time zone wins over locale (English UI on a PC in Brazil)', () => {
    expect(locateFromSystem('America/Sao_Paulo', 'en-US')?.countryCode).toBe('BR');
  });

  it('falls back to the locale region when the zone is not geographic', () => {
    const loc = locateFromSystem('UTC', 'en-GB');
    expect(loc?.countryCode).toBe('GB');
    expect(loc?.source).toBe('locale');
  });

  it('treats a bare language by its likely region (Intl maximises "en" to en-US)', () => {
    expect(locateFromSystem('UTC', 'en')?.countryCode).toBe('US');
  });

  it('returns null when nothing is known', () => {
    expect(locateFromSystem('Not/AZone', 'xx')).toBeNull();
  });

  it('generated table has valid coordinates and country codes', () => {
    const entries = Object.entries(TIMEZONE_LOCATIONS);
    expect(entries.length).toBeGreaterThan(400);
    for (const [, [cc, lat, lon]] of entries) {
      expect(cc).toMatch(/^[A-Z]{2}$/);
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    }
  });
});
