import { describe, expect, it } from 'vitest';
import { firstInterfaceLanguage, pickLanguage, rankFirst } from './language';

describe('pickLanguage', () => {
  it('speaks Polish when the browser lists Polish anywhere', () => {
    expect(pickLanguage(['pl-PL', 'en-GB'], 'Europe/London')).toBe('pl');
    expect(pickLanguage(['en-US', 'PL'], 'America/New_York')).toBe('pl');
  });

  it('speaks Polish on Poland’s time zone, also with an English browser', () => {
    expect(pickLanguage(['en-US', 'en'], 'Europe/Warsaw')).toBe('pl');
  });

  it('speaks English otherwise', () => {
    expect(pickLanguage(['en-GB'], 'Europe/London')).toBe('en');
    expect(pickLanguage(['de-DE', 'fr'], 'Europe/Berlin')).toBe('en');
    expect(pickLanguage([], undefined)).toBe('en');
  });
});

describe('firstInterfaceLanguage', () => {
  it('takes the first Polish or English tag of the ranked list', () => {
    expect(firstInterfaceLanguage(['de', 'en-gb', 'pl'])).toBe('en');
    expect(firstInterfaceLanguage(['pl', 'en'])).toBe('pl');
  });

  it('has none when the list has neither', () => {
    expect(firstInterfaceLanguage(['de'])).toBeUndefined();
    expect(firstInterfaceLanguage([])).toBeUndefined();
    expect(firstInterfaceLanguage(undefined)).toBeUndefined();
  });
});

describe('rankFirst', () => {
  it('moves the language to the front and keeps the others in order', () => {
    expect(rankFirst('en', ['pl', 'de', 'en-gb'])).toEqual(['en', 'pl', 'de']);
    expect(rankFirst('pl', [])).toEqual(['pl']);
  });
});
