import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { pickLanguage } from '../lib/language';
import enCatalog from './en/catalog.json';
import enCommon from './en/common.json';
import plCatalog from './pl/catalog.json';
import plCommon from './pl/common.json';

const browserLanguages = typeof navigator === 'undefined' ? [] : navigator.languages;

/** The language Oryo starts in until the user chooses one in settings (`prefs.language`, applied in App). */
export const detectedLanguage = pickLanguage(browserLanguages, Intl.DateTimeFormat().resolvedOptions().timeZone);

/**
 * The locale for dates and numbers in the current interface language: the browser's own tag for that language (e.g.
 * en-GB), so its region's format is kept, else the bare language.
 */
export function locale(): string {
  return browserLanguages.find((tag) => tag.toLowerCase().split('-')[0] === i18n.language) ?? i18n.language;
}

i18n.on('languageChanged', (language) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
});

void i18n.use(initReactI18next).init({
  lng: detectedLanguage,
  fallbackLng: 'en',
  supportedLngs: ['pl', 'en'],
  ns: ['common', 'catalog'],
  defaultNS: 'common',
  resources: { pl: { common: plCommon, catalog: plCatalog }, en: { common: enCommon, catalog: enCatalog } },
  interpolation: { escapeValue: false },
  returnNull: false,
});

export { i18n };
