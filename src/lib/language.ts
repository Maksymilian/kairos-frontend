/** The interface languages Oryo has (PRODUCT.md: Polish and English for now). */
export const LANGUAGES = ['pl', 'en'] as const;

/** One of the interface languages. */
export type Language = (typeof LANGUAGES)[number];

function baseOf(tag: string): string {
  return tag.toLowerCase().replace(/-.*/, '');
}

/**
 * Picks the interface language until the user chooses one: Polish when the browser lists Polish anywhere or the device
 * is on Poland's time zone (Oryo is for people in Poland first; many there run an English browser), otherwise English.
 */
export function pickLanguage(preferred: readonly string[], timeZone: string | undefined): Language {
  const polishBrowser = preferred.some((tag) => baseOf(tag) === 'pl');
  return polishBrowser || timeZone === 'Europe/Warsaw' ? 'pl' : 'en';
}

/** The first interface language in a ranked list of language tags (the account's preferred languages), if any. */
export function firstInterfaceLanguage(tags: readonly string[] | undefined): Language | undefined {
  for (const tag of tags ?? []) {
    const match = LANGUAGES.find((language) => language === baseOf(tag));
    if (match) return match;
  }
  return undefined;
}

/** The ranked list with `language` first; the other languages keep their order (they also rank matching). */
export function rankFirst(language: Language, tags: readonly string[]): string[] {
  return [language, ...tags.filter((tag) => baseOf(tag) !== language)];
}
