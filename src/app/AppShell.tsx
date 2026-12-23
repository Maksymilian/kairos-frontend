import { CalendarCheck, CloudUpload, Compass, LogIn, PlusCircle, UserRound, WifiOff, X } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { api } from '../api/api';
import wordmark from '../assets/oryo-wordmark.png';
import { useAuth } from '../auth/auth-context';
import { Avatar } from '../components/Avatar';
import ui from '../components/ui.module.css';
import { useOnline } from '../hooks/useOnline';
import { cx } from '../lib/cx';
import { firstInterfaceLanguage } from '../lib/language';
import { noticeDismissed } from '../outbox/outbox';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './AppShell.module.css';

const NAV = [
  { to: '/', key: 'nav.discover', icon: Compass, end: true },
  { to: '/meetings', key: 'nav.meetings', icon: CalendarCheck, end: false },
  { to: '/organize', key: 'nav.organize', icon: PlusCircle, end: false },
  { to: '/me', key: 'nav.me', icon: UserRound, end: false },
] as const;

function Notices() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const notices = useAppSelector((state) => state.outbox.notices);
  if (notices.length === 0) return null;
  return (
    <div className={styles.notices} role="status">
      {notices.map((notice) => (
        <div key={notice.id} className={styles.notice}>
          <p>
            <strong>{t(`outbox.failed.${notice.writeKind}`, { label: notice.label })}</strong>{' '}
            {t(`errors.${notice.code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') })}
          </p>
          <button type="button" className={cx(ui.button, ui.quiet, ui.small)} onClick={() => dispatch(noticeDismissed(notice.id))}>
            <X size={16} aria-hidden="true" />
            <span className="visually-hidden">{t('common.dismiss')}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

function ConnectionBanner() {
  const { t } = useTranslation();
  const auth = useAuth();
  const online = useOnline();
  const queued = useAppSelector((state) => state.outbox.items.length);
  const paused = useAppSelector((state) => state.outbox.pausedForLogin);
  if (paused && queued > 0) {
    return (
      <div className={cx(styles.banner, styles.bannerWarn)} role="status">
        <LogIn size={18} aria-hidden="true" />
        <span>{t('outbox.pausedForLogin', { count: queued })}</span>
        <button type="button" className={cx(ui.button, ui.small)} onClick={() => auth.logIn()}>
          {t('auth.logInAgain')}
        </button>
      </div>
    );
  }
  if (!online) {
    return (
      <div className={styles.banner} role="status">
        <WifiOff size={18} aria-hidden="true" />
        <span>{queued > 0 ? t('outbox.offlineQueued', { count: queued }) : t('outbox.offline')}</span>
      </div>
    );
  }
  if (queued > 0) {
    return (
      <div className={styles.banner} role="status">
        <CloudUpload size={18} aria-hidden="true" />
        <span>{t('outbox.sending', { count: queued })}</span>
      </div>
    );
  }
  return null;
}

/**
 * The frame of every signed-in screen: header with the wordmark, navigation (tabs on phones; "Me" shows the user's own
 * avatar), connection state. Speaks the language saved in the account's preferences, when there is one.
 */
export function AppShell() {
  const { t, i18n } = useTranslation();
  const profile = api.useOwnProfileQuery();
  const accountLanguage = firstInterfaceLanguage(profile.data?.preferredLanguages);

  useEffect(() => {
    if (accountLanguage && accountLanguage !== i18n.language) void i18n.changeLanguage(accountLanguage);
  }, [accountLanguage, i18n]);

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        {t('nav.skip')}
      </a>
      <header className={styles.header}>
        <NavLink to="/" className={styles.brand} aria-label={t('nav.home')}>
          <img src={wordmark} alt="Oryo" height={28} />
        </NavLink>
        <nav aria-label={t('nav.label')} className={styles.nav}>
          {NAV.map(({ to, key, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={styles.navLink}>
              <span className={styles.navIcon}>
                {to === '/me' && profile.data?.nicknameKey ? (
                  <Avatar nicknameKey={profile.data.nicknameKey} size={28} className={styles.navAvatar} />
                ) : (
                  <Icon size={20} aria-hidden="true" />
                )}
              </span>
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>
      </header>
      <ConnectionBanner />
      <Notices />
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
