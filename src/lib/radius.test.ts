import { describe, expect, it } from 'vitest';
import { clampRadius, DEFAULT_RADIUS_METERS, formatDistance } from './radius';

describe('clampRadius', () => {
  it('keeps the radius between 500 m and 10 km, in 100 m steps', () => {
    expect(clampRadius(1_340)).toBe(1_300);
    expect(clampRadius(120)).toBe(500);
    expect(clampRadius(25_000)).toBe(10_000);
    expect(clampRadius(500)).toBe(500);
    expect(clampRadius(10_000)).toBe(10_000);
    expect(clampRadius(Number.NaN)).toBe(DEFAULT_RADIUS_METERS);
  });
});

describe('formatDistance', () => {
  it('shows metres below 1 km and kilometres with the language decimal mark above', () => {
    expect(formatDistance(800, 'en')).toBe('800 m');
    expect(formatDistance(1_300, 'en')).toBe('1.3 km');
    expect(formatDistance(1_300, 'pl')).toBe('1,3 km');
    expect(formatDistance(10_000, 'pl')).toBe('10 km');
  });
});
