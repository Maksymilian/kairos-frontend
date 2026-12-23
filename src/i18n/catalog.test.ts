import { describe, expect, it } from 'vitest';
import enCatalog from './en/catalog.json';
import enCommon from './en/common.json';
import plCatalog from './pl/catalog.json';
import plCommon from './pl/common.json';

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keysOf(child, prefix ? `${prefix}.${key}` : key));
}

// Plural keys differ by language (Polish has few/many), so they are compared without their suffix.
function withoutPlurals(keys: string[]): string[] {
  return [...new Set(keys.map((key) => key.replace(/_(one|few|many|other)$/, '')))].sort();
}

describe('translations', () => {
  it('name the same 23 categories and activity types in Polish and English', () => {
    expect(Object.keys(plCatalog.categories)).toHaveLength(23);
    expect(Object.keys(enCatalog.categories).sort()).toEqual(Object.keys(plCatalog.categories).sort());
    expect(Object.keys(enCatalog.activityTypes).sort()).toEqual(Object.keys(plCatalog.activityTypes).sort());
    expect(Object.values(enCatalog.activityTypes).every((name) => name.length > 0)).toBe(true);
  });

  it('have the same interface texts in both languages', () => {
    expect(withoutPlurals(keysOf(enCommon))).toEqual(withoutPlurals(keysOf(plCommon)));
  });

  it('have every Polish plural form where English has a plural', () => {
    const polish = new Set(keysOf(plCommon));
    for (const key of keysOf(enCommon).filter((k) => k.endsWith('_other'))) {
      const base = key.slice(0, -'_other'.length);
      for (const form of ['one', 'few', 'many', 'other']) expect(polish.has(`${base}_${form}`), `${base}_${form}`).toBe(true);
    }
  });
});
