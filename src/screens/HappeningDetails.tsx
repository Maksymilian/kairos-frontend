import { CalendarClock, ChevronLeft, Hourglass, Settings2, Users } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/api';
import type { Happening, MyMeeting } from '../api/types';
import { CategoryIcon } from '../components/CategoryIcon';
import { categoryTone } from '../lib/category-tone';
import { MapBoundary } from '../components/MapBoundary';
import { PageHero } from '../components/PageHero';
import { Person } from '../components/Person';
import { Seats } from '../components/Seats';
import { HappeningBadge, MeetingBadge, QueuedBadge, SlotsBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { useNicknames } from '../hooks/useNicknames';
import { useCatalogText } from '../i18n/catalog-text';
import { cx } from '../lib/cx';
import { formatDateTime, formatTime } from '../lib/datetime';
import { submitWrite } from '../outbox/engine';
import { shallowEqual } from 'react-redux';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './HappeningDetails.module.css';
import { locale } from '../i18n/i18n';

const PlaceMap = lazy(async () => ({ default: (await import('../components/maps')).PlaceMap }));

/** Pending writes of the caller for one happening (join or withdraw waiting in the outbox). */
function usePendingFor(happeningId: string) {
  return useAppSelector((state) => state.outbox.items.filter((item) => 'happeningId' in item.write && item.write.happeningId === happeningId), shallowEqual);
}

function JoinPanel({ happening, meeting }: { happening: Happening; meeting: MyMeeting | undefined }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const pending = usePendingFor(happening.id);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const label = happening.title ?? '';

  async function send(kind: 'join' | 'withdraw') {
    setBusy(true);
    setError(undefined);
    const outcome = await dispatch(submitWrite({ kind, happeningId: happening.id }, label));
    setBusy(false);
    if (outcome.status === 'failed') setError(t(`errors.${outcome.failure.code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }));
  }

  const queued = pending.find((item) => item.write.kind === 'join' || item.write.kind === 'withdraw');
  if (queued) {
    return (
      <div className={styles.panel}>
        <QueuedBadge />
        <p>{queued.write.kind === 'join' ? t('happening.joinQueued') : t('happening.withdrawQueued')}</p>
      </div>
    );
  }

  const status = meeting?.status;
  const active = status === 'REQUESTED' || status === 'ACCEPTED' || status === 'JOINED';
  const deadlinePassed = happening.joiningDeadline !== undefined && Date.parse(happening.joiningDeadline) <= now;
  const closedReason =
    happening.status === 'FULLY_BOOKED'
      ? t('errors.HAPPENING_FULL')
      : happening.status !== 'OPEN'
        ? t('errors.HAPPENING_CLOSED')
        : deadlinePassed
          ? t('errors.JOINING_DEADLINE_PASSED')
          : undefined;

  return (
    <div className={styles.panel} data-joined={status === 'JOINED' || undefined}>
      {status && (
        <p className={styles.statusLine}>
          <MeetingBadge status={status} />
          <span>{t(`happening.statusExplained.${status}`)}</span>
        </p>
      )}
      {status === 'REJECTED' && meeting?.rejectionReason && <p className={ui.hint}>{t(`errors.${meeting.rejectionReason}`)}</p>}
      {active ? (
        <button type="button" className={cx(ui.button, ui.danger)} onClick={() => void send('withdraw')} disabled={busy}>
          {status === 'JOINED' ? t('happening.withdraw') : t('happening.withdrawRequest')}
        </button>
      ) : closedReason ? (
        <p className={ui.hint}>{closedReason}</p>
      ) : (
        <button type="button" className={cx(ui.button, ui.sun)} onClick={() => void send('join')} disabled={busy}>
          {happening.requiresApproval ? t('happening.askToJoin') : t('happening.join')}
        </button>
      )}
      {!active && !closedReason && happening.requiresApproval && <p className={ui.hint}>{t('happening.approvalNote')}</p>}
      <div aria-live="assertive">{error && <p className={ui.error}>{error}</p>}</div>
    </div>
  );
}

function Participants({ happeningId, organizerAccountId }: { happeningId: string; organizerAccountId: string }) {
  const { t } = useTranslation();
  const participants = api.useParticipantsQuery(happeningId);
  useNicknames((participants.data ?? []).map((p) => p.userAccountId).concat(organizerAccountId));
  if (!participants.data) return null;
  return (
    <section className={styles.section} aria-labelledby="participants-title">
      <h2 id="participants-title" className={styles.sectionTitle}>
        <Users size={18} aria-hidden="true" />
        {t('happening.participants', { count: participants.data.length })}
      </h2>
      <ul className={styles.people}>
        {participants.data.map((participant) => (
          <li key={participant.userAccountId}>
            <Person accountId={participant.userAccountId} note={participant.role === 'ORGANIZER' ? t('happening.organizer') : undefined} size={36} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The happening's places as seats in the hero: everyone by avatar for those who may see them, else the organizer. */
function HeroSeats({ happening, seesPeople, invite }: { happening: Happening; seesPeople: boolean; invite: boolean }) {
  const { t } = useTranslation();
  const participants = api.useParticipantsQuery(happening.id, { skip: !seesPeople });
  const people = participants.data
    ? [...participants.data].sort((a, b) => Number(b.role === 'ORGANIZER') - Number(a.role === 'ORGANIZER')).map((p) => p.userAccountId)
    : [happening.organizerAccountId];
  useNicknames(people);
  if (!happening.capacity) return null;
  return (
    <div className={styles.heroSeats}>
      <Seats capacity={happening.capacity.maximum} occupied={happening.occupied} people={people} size={44} />
      {invite && <span className={styles.yourPlace}>{t('happening.yourPlace')}</span>}
    </div>
  );
}

/** One happening: what, when, where (exact only for the organizer and joined participants), who organizes, join or withdraw. */
export function HappeningDetails() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const text = useCatalogText();
  const happening = api.useHappeningQuery(id);
  const mine = api.useMyMeetingsQuery();
  const data = happening.data;
  useNicknames(data ? [data.organizerAccountId] : []);

  if (happening.isLoading) {
    return (
      <div className={ui.page} aria-busy="true">
        <div className={cx(ui.skeleton, styles.headerSkeleton)} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className={ui.page}>
        <div className={ui.empty}>
          <h1>{t('happening.notFound')}</h1>
          <p className={ui.muted}>{happening.error && 'kind' in happening.error && happening.error.kind === 'network' ? t('discover.offlineNoResults') : t('happening.notFoundBody')}</p>
          <Link to="/" className={cx(ui.button, ui.secondary)}>
            {t('nav.discover')}
          </Link>
        </div>
      </div>
    );
  }

  const meeting = mine.data?.find((p) => p.happeningId === data.id);
  const joined = meeting?.status === 'JOINED';
  const taking = meeting?.status === 'REQUESTED' || meeting?.status === 'ACCEPTED' || joined;
  const location = data.location;

  return (
    <article className={styles.article}>
      <PageHero>
        <button type="button" className={cx(ui.button, ui.onDark, ui.small, styles.back)} onClick={() => navigate(-1)}>
          <ChevronLeft size={18} aria-hidden="true" />
          {t('common.back')}
        </button>
        <p className={styles.kind}>
          <span className={styles.kindIcon} data-tone={categoryTone(data.categoryId)}>
            <CategoryIcon categoryId={data.categoryId} size={18} />
          </span>
          {text.category(data.categoryId)} · {text.activityType(data.activityTypeId)}
        </p>
        <h1>{data.title}</h1>
        <div className={styles.badges}>
          {data.status !== 'OPEN' && <HappeningBadge status={data.status} />}
          {data.availableSlots !== undefined && data.status === 'OPEN' && <SlotsBadge available={data.availableSlots} />}
        </div>
        <HeroSeats
          happening={data}
          seesPeople={data.organizer || joined}
          invite={!data.organizer && !taking && data.status === 'OPEN' && (data.availableSlots ?? 0) > 0}
        />
      </PageHero>
      <div className={ui.page}>

        <div className={styles.facts}>
          {data.startsAt && data.endsAt && (
            <p className={styles.fact}>
              <CalendarClock size={20} aria-hidden="true" />
              <span className="tabular">
                {formatDateTime(data.startsAt, locale())} – {formatTime(data.endsAt, locale())}
              </span>
            </p>
          )}
          {data.joiningDeadline && (
            <p className={styles.fact}>
              <Hourglass size={20} aria-hidden="true" />
              <span className="tabular">{t('happening.deadline', { time: formatDateTime(data.joiningDeadline, locale()) })}</span>
            </p>
          )}
          {data.capacity && (
            <p className={styles.fact}>
              <Users size={20} aria-hidden="true" />
              <span className="tabular">{t('happening.occupancy', { occupied: data.occupied, maximum: data.capacity.maximum })}</span>
            </p>
          )}
        </div>

        <div className={styles.organizerRow}>
          <Person accountId={data.organizerAccountId} note={t('happening.organizer')} size={44} />
          {data.organizer && (
            <Link to={`/organize/${data.id}`} className={cx(ui.button, ui.secondary, ui.small)}>
              <Settings2 size={16} aria-hidden="true" />
              {t('happening.manage')}
            </Link>
          )}
        </div>

        {!data.organizer && <JoinPanel happening={data} meeting={meeting} />}

        {data.description && <p className={styles.description}>{data.description}</p>}

        {location && (
          <section className={styles.section} aria-labelledby="place-title">
            <h2 id="place-title" className={styles.sectionTitle}>
              {t('happening.place')}
            </h2>
            <MapBoundary>
              <Suspense fallback={<div className={cx(ui.skeleton, styles.mapSkeleton)} />}>
                <PlaceMap location={location} precision={location.precision} categoryId={data.categoryId} />
              </Suspense>
            </MapBoundary>
            <p className={ui.hint}>{location.precision === 'EXACT' ? t('happening.exactPlaceNote') : t('happening.approximatePlaceNote')}</p>
          </section>
        )}

        {(data.organizer || joined) && <Participants happeningId={data.id} organizerAccountId={data.organizerAccountId} />}
      </div>
    </article>
  );
}
