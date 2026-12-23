import { useTranslation } from 'react-i18next';

/** Returns functions naming catalog codes in the interface language; a code without a text is shown as the code. */
export function useCatalogText() {
  const { t } = useTranslation('catalog');
  return {
    category: (code: string | undefined) => (code ? t(`categories.${code}`, { defaultValue: code }) : ''),
    activityType: (code: string | undefined) => (code ? t(`activityTypes.${code}`, { defaultValue: code }) : ''),
  };
}
