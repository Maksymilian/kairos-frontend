import { iso1A2Code } from '@rapideditor/country-coder';

/** Returns the ISO 3166-1 alpha-2 country at a point, worked out in the browser (the position never leaves the device). */
export function countryAt(longitude: number, latitude: number): string | undefined {
  return iso1A2Code([longitude, latitude]) ?? undefined;
}
