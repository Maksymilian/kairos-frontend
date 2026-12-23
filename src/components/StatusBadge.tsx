import { useTranslation } from 'react-i18next';
import type { HappeningStatus, MeetingStatus } from '../api/types';
import { cx } from '../lib/cx';
import ui from './ui.module.css';

const MEETING_TONE: Record<MeetingStatus, string | undefined> = {
  REQUESTED: ui.badgeWarn,
  ACCEPTED: ui.badgeWarn,
  JOINED: ui.badgeSuccess,
  WITHDRAWN: ui.badgeNeutral,
  REJECTED: ui.badgeDanger,
};

const HAPPENING_TONE: Record<HappeningStatus, string | undefined> = {
  CREATED: ui.badgeNeutral,
  OPEN: ui.badgeSuccess,
  FULLY_BOOKED: ui.badgeWarn,
  CANCELLED: ui.badgeDanger,
  EXPIRED: ui.badgeNeutral,
  COMPLETED: ui.badgeNeutral,
};

/** The status of the caller's meeting, in words. */
export function MeetingBadge({ status }: { status: MeetingStatus }) {
  const { t } = useTranslation();
  return <span className={cx(ui.badge, MEETING_TONE[status])}>{t(`meetingStatus.${status}`)}</span>;
}

/** The status of a happening, in words. */
export function HappeningBadge({ status }: { status: HappeningStatus }) {
  const { t } = useTranslation();
  return <span className={cx(ui.badge, HAPPENING_TONE[status])}>{t(`happeningStatus.${status}`)}</span>;
}

/** Free places of a happening. */
export function SlotsBadge({ available }: { available: number }) {
  const { t } = useTranslation();
  return <span className={cx(ui.badge, available > 0 ? ui.badgeSlots : ui.badgeNeutral)}>{t('happening.freePlaces', { count: available })}</span>;
}

/** A write waiting in the outbox. */
export function QueuedBadge() {
  const { t } = useTranslation();
  return <span className={cx(ui.badge, ui.badgeNeutral)}>{t('outbox.waiting')}</span>;
}
