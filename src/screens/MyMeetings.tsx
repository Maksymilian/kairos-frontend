import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '../api/api';
import type { MyMeeting } from '../api/types';
import { HappeningRow } from '../components/HappeningRow';
import { PageHero } from '../components/PageHero';
import { HappeningBadge, MeetingBadge, QueuedBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { submitWrite } from '../outbox/engine';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './Lists.module.css';

function isActive(happening: MyMeeting['happening']): boolean {
  return (happening.status === 'OPEN' || happening.status === 'FULLY_BOOKED') && (!happening.endsAt || Date.parse(happening.endsAt) > Date.now());
}

function MeetingItem({ meeting }: { meeting: MyMeeting }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [error, setError] = useState<string>();
  const queued = useAppSelector((state) =>
    state.outbox.items.some((item) => (item.write.kind === 'withdraw' || item.write.kind === 'join') && item.write.happeningId === meeting.happeningId),
  );
  const { happening, status } = meeting;
  const canWithdraw = (status === 'REQUESTED' || status === 'ACCEPTED' || status === 'JOINED') && isActive(happening);

  async function withdraw() {
    setError(undefined);
    const outcome = await dispatch(submitWrite({ kind: 'withdraw', happeningId: happening.id }, happening.title ?? ''));
    if (outcome.status === 'failed') setError(t(`errors.${outcome.failure.code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }));
  }

  return (
    <li className={styles.item}>
      <HappeningRow
        to={`/happenings/${happening.id}`}
        title={happening.title}
        categoryId={happening.categoryId}
        activityTypeId={happening.activityTypeId}
        startsAt={happening.startsAt}
        badges={
          <>
            {queued ? <QueuedBadge /> : <MeetingBadge status={status} />}
            {!isActive(happening) && happening.status !== 'OPEN' && <HappeningBadge status={happening.status} />}
          </>
        }
      />
      {canWithdraw && !queued && (
        <div className={styles.itemActions}>
          <span className={ui.hint}>{t(`happening.statusExplained.${status}`)}</span>
          <button type="button" className={cx(ui.button, ui.quiet, ui.small)} onClick={() => void withdraw()}>
            {status === 'JOINED' ? t('happening.withdraw') : t('happening.withdrawRequest')}
          </button>
        </div>
      )}
      {error && <p className={ui.error}>{error}</p>}
    </li>
  );
}

/** The caller's meetings: coming up, waiting for the organizer, and earlier ones. */
export function MyMeetings() {
  const { t } = useTranslation();
  const mine = api.useMyMeetingsQuery();
  const all = mine.data ?? [];
  const groups = [
    { key: 'upcoming', items: all.filter((p) => p.status === 'JOINED' && isActive(p.happening)) },
    { key: 'waiting', items: all.filter((p) => (p.status === 'REQUESTED' || p.status === 'ACCEPTED') && isActive(p.happening)) },
    {
      key: 'earlier',
      items: all.filter((p) => !(isActive(p.happening) && (p.status === 'JOINED' || p.status === 'REQUESTED' || p.status === 'ACCEPTED'))),
    },
  ] as const;

  return (
    <>
      <PageHero>
        <h1>{t('meetings.title')}</h1>
        <p>{t('meetings.lead')}</p>
      </PageHero>
      <div className={ui.page}>
        {mine.isLoading && <div className={cx(ui.skeleton, styles.skeleton)} aria-busy="true" />}
        {mine.isError && !mine.data && <p className={ui.error}>{t('common.loadFailed')}</p>}
        {mine.data && all.length === 0 && (
          <div className={ui.empty}>
            <p>{t('meetings.empty')}</p>
            <Link to="/" className={cx(ui.button, ui.sun)}>
              {t('meetings.findOne')}
            </Link>
          </div>
        )}
        {groups.map(
          ({ key, items }) =>
            items.length > 0 && (
              <section key={key} className={styles.group} aria-labelledby={`group-${key}`}>
                <h2 id={`group-${key}`} className={styles.groupTitle}>
                  {t(`meetings.${key}`)}
                </h2>
                <ul className={ui.list}>
                  {items.map((meeting) => (
                    <MeetingItem key={meeting.id} meeting={meeting} />
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </>
  );
}
