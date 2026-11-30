import { describe, expect, it } from 'vitest';
import { formatCountdown } from './countdown';

describe('formatCountdown', () => {
  it('formats under a day as hh:mm:ss', () => {
    expect(formatCountdown((4 * 3600 + 13 * 60 + 9) * 1000)).toBe('04:13:09');
    expect(formatCountdown(59_000)).toBe('00:00:59');
  });

  it('formats a day or more as days, hours and minutes', () => {
    expect(formatCountdown((2 * 86_400 + 4 * 3600 + 13 * 60 + 9) * 1000)).toBe('2d 04h 13m');
    expect(formatCountdown(86_400_000)).toBe('1d 00h 00m');
  });

  it('rounds up so it never shows zero before the moment', () => {
    expect(formatCountdown(1)).toBe('00:00:01');
    expect(formatCountdown(86_400_000 - 1)).toBe('1d 00h 00m');
  });

  it('clamps past moments to zero', () => {
    expect(formatCountdown(0)).toBe('00:00:00');
    expect(formatCountdown(-5000)).toBe('00:00:00');
  });
});
