import { useCallback, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/api';
import { useAuth } from '../auth/auth-context';
import ui from '../components/ui.module.css';
import { useOnline } from '../hooks/useOnline';
import { cx } from '../lib/cx';
import { drainOutbox } from '../outbox/engine';
import { outboxCleared, resumed } from '../outbox/outbox';
import { Landing } from '../screens/Landing';
import { LocationStep } from '../screens/LocationStep';
import { VerifyEmail } from '../screens/VerifyEmail';
import { sessionEnded, sessionStarted } from '../store/session';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './SessionGate.module.css';

function Splash({ message, children }: { message?: string; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles.splash}>
      <div className={styles.status} role="status" aria-live="polite">
        {!children && <span className={styles.dot} aria-hidden="true" />}
        <p className={ui.muted}>{message ?? t('common.loading')}</p>
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}

/**
 * Lets only logged-in users with a verified e-mail into the app. After a login it records the session once
 * (`POST /web/identity/session`, which also creates the account on the first login), then sends queued writes.
 * Before the first screen it asks once for the location.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const auth = useAuth();
  const online = useOnline();
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.session);
  const locationAnswer = useAppSelector((state) => state.prefs.location);
  const [startSession, { isError, error }] = api.useStartSessionMutation();
  const current = auth.subject !== undefined && session.subject === auth.subject;
  const subject = auth.subject;

  const recordSession = useCallback(() => {
    if (!subject) return;
    void startSession()
      .unwrap()
      .then((started) => dispatch(sessionStarted({ subject, userAccountId: started.userAccountId, emailStatus: started.emailStatus })))
      .catch(() => undefined);
  }, [subject, startSession, dispatch]);

  useEffect(() => {
    if (auth.status !== 'authenticated' || !subject || current || !online) return;
    // Data on this device belongs to one account: a different login starts clean.
    if (session.subject !== undefined) {
      dispatch(outboxCleared());
      dispatch(api.util.resetApiState());
      dispatch(sessionEnded());
    }
    recordSession();
  }, [auth.status, subject, current, online, session.subject, recordSession, dispatch]);

  useEffect(() => {
    if (!current || session.emailStatus !== 'VERIFIED') return;
    dispatch(resumed());
    void dispatch(drainOutbox());
    const onOnline = () => void dispatch(drainOutbox());
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [current, session.emailStatus, dispatch]);

  if (auth.status === 'loading') return <Splash />;
  if (auth.status !== 'authenticated' || !auth.subject) return <Landing />;
  if (!current) {
    if (!online) return <Splash message={t('auth.offlineLogin')} />;
    if (isError) {
      // The backend refused the login itself (401): retrying won't help, a new login might.
      const rejected = error !== undefined && 'kind' in error && error.kind === 'auth';
      return (
        <Splash message={rejected ? t('auth.sessionRejected') : t('auth.sessionFailed')}>
          {!rejected && (
            <button type="button" className={ui.button} onClick={recordSession}>
              {t('auth.tryAgain')}
            </button>
          )}
          <button type="button" className={cx(ui.button, ui.secondary)} onClick={() => auth.logOut()}>
            {t('auth.logOut')}
          </button>
        </Splash>
      );
    }
    return <Splash />;
  }
  if (session.emailStatus !== 'VERIFIED') return <VerifyEmail subject={auth.subject} />;
  // Asked once per device, right on entering the app; a browser without geolocation has nothing to ask.
  if (locationAnswer === undefined && 'geolocation' in navigator) return <LocationStep />;
  return children;
}
