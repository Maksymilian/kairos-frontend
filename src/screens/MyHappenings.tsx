import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '../api/api';
import type { Happening } from '../api/types';
import { CategoryIcon } from '../components/CategoryIcon';
import { HappeningRow } from '../components/HappeningRow';
import { PageHero } from '../components/PageHero';
import { HappeningBadge, QueuedBadge, SlotsBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { shallowEqual } from 'react-redux';
import { useAppSelector } from '../store/store';
import styles from './Lists.module.css';

function ended(happening: Happening): boolean {
  return happening.status === 'CANCELLED' || happening.status === 'EXPIRED' || happening.status === 'COMPLETED';
}

/** The caller's happenings as organizer: drafts, open ones and past ones, plus creates still waiting to be sent. */
export function MyHappenings() {
  const { t } = useTranslation();
  const mine = api.useMyHappeningsQuery();
  const queuedCreates = useAppSelector((state) => state.outbox.items.filter((item) => item.write.kind === 'create'), shallowEqual);
  const all = mine.data ?? [];
  const groups = [
    { key: 'drafts', items: all.filter((g) => g.status === 'CREATED') },
    { key: 'open', items: all.filter((g) => g.status === 'OPEN' || g.status === 'FULLY_BOOKED') },
    { key: 'past', items: all.filter((g) => ended(g)) },
  ] as const;

  return (
    <>
      <PageHero>
        <div className={ui.pageHeader}>
          <div className={styles.heroText}>
            <h1>{t('organize.title')}</h1>
            <p>{t('organize.lead')}</p>
          </div>
          <Link to="/organize/new" className={cx(ui.button, ui.sun)}>
            <Plus size={18} aria-hidden="true" />
            {t('organize.new')}
          </Link>
        </div>
      </PageHero>
      <div className={ui.page}>

        {queuedCreates.length > 0 && (
          <ul className={ui.list} aria-label={t('outbox.waiting')}>
            {queuedCreates.map((item) => (
              <li key={item.id} className={cx(ui.card, ui.row)}>
                <CategoryIcon categoryId={item.write.kind === 'create' ? item.write.change.categoryId : undefined} size={20} />
                <span className={styles.groupTitle}>{item.label || t('happening.untitled')}</span>
                <QueuedBadge />
              </li>
            ))}
          </ul>
        )}

        {mine.isLoading && <div className={cx(ui.skeleton, styles.skeleton)} aria-busy="true" />}
        {mine.isError && !mine.data && <p className={ui.error}>{t('common.loadFailed')}</p>}
        {mine.data && all.length === 0 && queuedCreates.length === 0 && (
          <div className={ui.empty}>
            <p>{t('organize.empty')}</p>
          </div>
        )}

        {groups.map(
          ({ key, items }) =>
            items.length > 0 && (
              <section key={key} className={styles.group} aria-labelledby={`group-${key}`}>
                <h2 id={`group-${key}`} className={styles.groupTitle}>
                  {t(`organize.${key}`)}
                </h2>
                <ul className={ui.list}>
                  {items.map((happening) => (
                    <li key={happening.id}>
                      <HappeningRow
                        to={`/organize/${happening.id}`}
                        title={happening.title}
                        categoryId={happening.categoryId}
                        activityTypeId={happening.activityTypeId}
                        startsAt={happening.startsAt}
                        badges={
                          <>
                            <HappeningBadge status={happening.status} />
                            {happening.status === 'OPEN' && happening.availableSlots !== undefined && <SlotsBadge available={happening.availableSlots} />}
                            {happening.hasDraftEdits && <span className={cx(ui.badge, ui.badgeWarn)}>{t('organize.unpublished')}</span>}
                          </>
                        }
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </>
  );
}
