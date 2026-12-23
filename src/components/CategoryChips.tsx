import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CatalogCategory } from '../api/types';
import { useCatalogText } from '../i18n/catalog-text';
import ui from './ui.module.css';
import { CategoryIcon } from './CategoryIcon';
import styles from './CategoryChips.module.css';

/** Category filter: any number of categories; none selected means every category. */
export function CategoryChips({
  categories,
  selected,
  onToggle,
  onClear,
}: {
  categories: readonly CatalogCategory[];
  selected: readonly string[];
  onToggle: (categoryId: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const text = useCatalogText();
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>
        {t('discover.categories')}
        <span className={styles.count}>{selected.length === 0 ? t('discover.allCategories') : t('discover.selectedCount', { count: selected.length })}</span>
      </legend>
      <div className={styles.chips}>
        <button type="button" className={ui.chip} aria-pressed={selected.length === 0} onClick={onClear}>
          {selected.length === 0 && <Check size={16} aria-hidden="true" />}
          {t('discover.all')}
        </button>
        {categories.map(({ categoryId }) => (
          <button key={categoryId} type="button" className={ui.chip} aria-pressed={selected.includes(categoryId)} onClick={() => onToggle(categoryId)}>
            <CategoryIcon categoryId={categoryId} size={16} />
            {text.category(categoryId)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
