import { ChevronRight, Clock, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useCatalogText } from '../i18n/catalog-text';
import { formatDateTime } from '../lib/datetime';
import { categoryTone } from '../lib/category-tone';
import { CategoryIcon } from './CategoryIcon';
import styles from './HappeningRow.module.css';
import { locale } from '../i18n/i18n';

/** One happening in a list: category, title, activity type, time and the badges that matter for the list. */
export function HappeningRow({
  to,
  title,
  categoryId,
  activityTypeId,
  startsAt,
  place,
  badges,
  selected = false,
}: {
  to: string;
  title: string | undefined;
  categoryId: string | undefined;
  activityTypeId: string | undefined;
  startsAt: string | undefined;
  place?: string;
  badges?: ReactNode;
  selected?: boolean;
}) {
  const { t } = useTranslation();
  const text = useCatalogText();
  return (
    <Link to={to} className={styles.row} data-selected={selected}>
      <span className={styles.layout}>
        <span className={styles.icon} data-tone={categoryTone(categoryId)}>
          <CategoryIcon categoryId={categoryId} size={22} />
        </span>
        <span className={styles.body}>
          <span className={styles.title}>{title || t('happening.untitled')}</span>
          <span className={styles.meta}>
            {activityTypeId && <span>{text.activityType(activityTypeId)}</span>}
            {startsAt && (
              <span className={styles.metaItem}>
                <Clock size={14} aria-hidden="true" />
                <span className="tabular">{formatDateTime(startsAt, locale())}</span>
              </span>
            )}
            {place && (
              <span className={styles.metaItem}>
                <MapPin size={14} aria-hidden="true" />
                <span className="tabular">{place}</span>
              </span>
            )}
          </span>
        </span>
        {badges && <span className={styles.badges}>{badges}</span>}
        <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
      </span>
    </Link>
  );
}
