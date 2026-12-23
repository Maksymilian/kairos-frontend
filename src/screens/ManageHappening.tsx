import { CalendarClock, ChevronLeft, Eye, History, Pencil, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { api } from '../api/api';
import type { Happening } from '../api/types';
import { CategoryIcon } from '../components/CategoryIcon';
import { categoryTone } from '../lib/category-tone';
import { PageHero } from '../components/PageHero';
import { Person } from '../components/Person';
import { Seats } from '../components/Seats';
import { HappeningBadge, QueuedBadge, SlotsBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { useNicknames } from '../hooks/useNicknames';
import { useCatalogText } from '../i18n/catalog-text';
import { cx } from '../lib/cx';
import { formatDateTime, formatTime } from '../lib/datetime';
import { submitWrite } from '../outbox/engine';
import type { Write } from '../outbox/outbox';
import { shallowEqual } from 'react-redux';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './ManageHappening.module.css';
import { locale } from '../i18n/i18n';

type Action = Extract<Write, { kind: 'publish' | 'cancel' | 'complete' }>['kind'];

function useSend(happening: Happening) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function send(write: Write) {
    setBusy(true);
    setError(undefined);
    const outcome = await dispatch(submitWrite(write, happening.title ?? ''));
    setBusy(false);
    if (outcome.status === 'failed') setError(t(`errors.${outcome.failure.code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }));
  }
  return { send, error, busy };
}

function Requests({ happening }: { happening: Happening }) {
  const { t } = useTranslation();
  const requests = api.useRequestsQuery(happening.id);
  const queuedAccepts = useAppSelector((state) =>
    state.outbox.items.flatMap((item) => (item.write.kind === 'accept' && item.write.happeningId === happening.id ? [item.write.meetingId] : [])),
    shallowEqual,
  );
  const { send, error, busy } = useSend(happening);
  const open = (requests.data ?? []).filter((r) => r.status === 'REQUESTED' || r.status === 'ACCEPTED');
  useNicknames(open.map((r) => r.userAccountId));
  if (!happening.requiresApproval && open.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby="requests-title">
      <h2 id="requests-title">{t('manage.requests', { count: open.length })}</h2>
      {requests.data && open.length === 0 && <p className={ui.muted}>{t('manage.noRequests')}</p>}
      <ul className={ui.list}>
        {open.map((request) => (
          <li key={request.id} className={cx(ui.card, styles.person)}>
            <Person accountId={request.userAccountId} note={t('manage.requestedAt', { time: formatDateTime(request.requestedAt, locale()) })} />
            {queuedAccepts.includes(request.id) ? (
              <QueuedBadge />
            ) : (
              <button
                type="button"
                className={cx(ui.button, ui.small)}
                disabled={busy}
                onClick={() => void send({ kind: 'accept', happeningId: happening.id, meetingId: request.id })}
              >
                {t('manage.accept')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div aria-live="assertive">{error && <p className={ui.error}>{error}</p>}</div>
    </section>
  );
}

function ParticipantList({ happening }: { happening: Happening }) {
  const { t } = useTranslation();
  const participants = api.useParticipantsQuery(happening.id);
  useNicknames((participants.data ?? []).map((p) => p.userAccountId));
  const joined = (participants.data ?? []).filter((p) => p.role === 'PARTICIPANT');
  return (
    <section className={styles.section} aria-labelledby="joined-title">
      <h2 id="joined-title">
        <Users size={20} aria-hidden="true" /> {t('manage.joined', { count: joined.length })}
      </h2>
      {participants.data && joined.length === 0 && <p className={ui.muted}>{t('manage.nobodyYet')}</p>}
      <ul className={styles.people}>
        {joined.map((participant) => (
          <li key={participant.userAccountId}>
            <Person
              accountId={participant.userAccountId}
              size={36}
              note={participant.joinedAt ? t('manage.joinedAt', { time: formatDateTime(participant.joinedAt, locale()) }) : undefined}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Versions({ happeningId }: { happeningId: string }) {
  const { t } = useTranslation();
  const versions = api.useVersionsQuery(happeningId);
  if (!versions.data || versions.data.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby="versions-title">
      <h2 id="versions-title">
        <History size={20} aria-hidden="true" /> {t('manage.versions')}
      </h2>
      <ol className={styles.versions} reversed>
        {[...versions.data].reverse().map((version) => (
          <li key={version.version}>
            <span className={styles.versionNumber}>{t('manage.version', { number: version.version })}</span>
            <span className={cx(ui.muted, 'tabular')}>{formatDateTime(version.publishedAt, locale())}</span>
            {version.rollbackOf !== undefined && <span className={cx(ui.badge, ui.badgeNeutral)}>{t('manage.restoredFrom', { number: version.rollbackOf })}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Everyone in the happening as seats, the organizer first. */
function ManageSeats({ happening }: { happening: Happening }) {
  const participants = api.useParticipantsQuery(happening.id, { skip: happening.status === 'CREATED' });
  const people = (participants.data ?? [])
    .slice()
    .sort((a, b) => Number(b.role === 'ORGANIZER') - Number(a.role === 'ORGANIZER'))
    .map((p) => p.userAccountId);
  useNicknames(people);
  if (!happening.capacity) return null;
  return <Seats capacity={happening.capacity.maximum} occupied={happening.occupied} people={people.length > 0 ? people : [happening.organizerAccountId]} size={40} />;
}

/** The organizer's view of one happening: publish, edit, accept requests, cancel, complete, versions. */
export function ManageHappening() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const text = useCatalogText();
  const happening = api.useHappeningQuery(id);
  const pending = useAppSelector((state) => state.outbox.items.filter((item) => 'happeningId' in item.write && item.write.happeningId === id), shallowEqual);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [now] = useState(() => Date.now());
  const data = happening.data;
  const sender = useSend(data ?? ({ id, title: '' } as Happening));

  if (happening.isLoading) return <div className={cx(ui.page, ui.skeleton, styles.skeleton)} aria-busy="true" />;
  if (!data || !data.organizer) {
    return (
      <div className={ui.page}>
        <div className={ui.empty}>
          <h1>{t('happening.notFound')}</h1>
          <Link to="/organize" className={cx(ui.button, ui.secondary)}>
            {t('organize.title')}
          </Link>
        </div>
      </div>
    );
  }

  const active = data.status === 'OPEN' || data.status === 'FULLY_BOOKED';
  const ended = data.endsAt !== undefined && Date.parse(data.endsAt) <= now;
  const canPublish = data.status === 'CREATED' || (active && data.hasDraftEdits);
  const queuedKinds = pending.map((item) => item.write.kind);
  const act = (kind: Action) => void sender.send({ kind, happeningId: data.id });

  return (
    <>
      <PageHero>
        <Link to="/organize" className={cx(ui.button, ui.onDark, ui.small, styles.back)}>
          <ChevronLeft size={18} aria-hidden="true" />
          {t('organize.title')}
        </Link>
        <p className={styles.kind}>
          <span className={styles.kindIcon} data-tone={categoryTone(data.categoryId)}>
            <CategoryIcon categoryId={data.categoryId} size={18} />
          </span>
          {text.category(data.categoryId)}
          {data.activityTypeId && ` · ${text.activityType(data.activityTypeId)}`}
        </p>
        <h1>{data.title || t('happening.untitled')}</h1>
        <div className={ui.actions}>
          <HappeningBadge status={data.status} />
          {data.status === 'OPEN' && data.availableSlots !== undefined && <SlotsBadge available={data.availableSlots} />}
          {data.hasDraftEdits && <span className={cx(ui.badge, ui.badgeWarn)}>{t('organize.unpublished')}</span>}
          {pending.length > 0 && <QueuedBadge />}
        </div>
        {data.startsAt && data.endsAt && (
          <p className={styles.fact}>
            <CalendarClock size={18} aria-hidden="true" />
            <span className="tabular">
              {formatDateTime(data.startsAt, locale())} – {formatTime(data.endsAt, locale())}
            </span>
          </p>
        )}
        {data.capacity && <p className="tabular">{t('happening.occupancy', { occupied: data.occupied, maximum: data.capacity.maximum })}</p>}
        <ManageSeats happening={data} />
      </PageHero>
      <div className={ui.page}>

        <section className={cx(ui.card, styles.actionsCard)} aria-label={t('manage.actions')}>
          {data.status === 'CREATED' && <p className={ui.hint}>{t('manage.draftNote')}</p>}
          {data.hasDraftEdits && <p className={ui.hint}>{t('manage.unpublishedNote')}</p>}
          <div className={ui.actions}>
            {canPublish && !queuedKinds.includes('publish') && (
              <button type="button" className={cx(ui.button, ui.sun)} disabled={sender.busy} onClick={() => act('publish')}>
                {data.status === 'CREATED' ? t('manage.publish') : t('manage.publishChanges')}
              </button>
            )}
            {(data.status === 'CREATED' || (active && !ended)) && (
              <Link to={`/organize/${data.id}/edit`} className={cx(ui.button, ui.secondary)}>
                <Pencil size={16} aria-hidden="true" />
                {t('manage.edit')}
              </Link>
            )}
            {data.status !== 'CREATED' && (
              <Link to={`/happenings/${data.id}`} className={cx(ui.button, ui.quiet)}>
                <Eye size={16} aria-hidden="true" />
                {t('manage.viewAsOthers')}
              </Link>
            )}
            {active && ended && !queuedKinds.includes('complete') && (
              <button type="button" className={cx(ui.button, ui.secondary)} disabled={sender.busy} onClick={() => act('complete')}>
                {t('manage.complete')}
              </button>
            )}
          </div>
          {active && !confirmCancel && !queuedKinds.includes('cancel') && (
            <button type="button" className={cx(ui.button, ui.quiet, styles.cancel)} onClick={() => setConfirmCancel(true)}>
              {t('manage.cancel')}
            </button>
          )}
          {confirmCancel && (
            <div className={styles.confirm} role="group" aria-label={t('manage.cancel')}>
              <p>{t('manage.cancelConfirm')}</p>
              <div className={ui.actions}>
                <button
                  type="button"
                  className={cx(ui.button, ui.danger)}
                  disabled={sender.busy}
                  onClick={() => {
                    setConfirmCancel(false);
                    act('cancel');
                  }}
                >
                  {t('manage.cancelYes')}
                </button>
                <button type="button" className={cx(ui.button, ui.quiet)} onClick={() => setConfirmCancel(false)}>
                  {t('manage.cancelNo')}
                </button>
              </div>
            </div>
          )}
          <div aria-live="assertive">{sender.error && <p className={ui.error}>{sender.error}</p>}</div>
        </section>

        {data.status !== 'CREATED' && <Requests happening={data} />}
        {data.status !== 'CREATED' && <ParticipantList happening={data} />}
        {data.status !== 'CREATED' && <Versions happeningId={data.id} />}
        {data.status === 'CREATED' && pending.length === 0 && <p className={ui.muted}>{t('manage.notPublishedYet')}</p>}
      </div>
    </>
  );
}
