import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/api';
import { useAuth } from '../auth/auth-context';
import { Avatar } from '../components/Avatar';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { sessionStarted } from '../store/session';
import { useAppDispatch } from '../store/store';
import styles from './VerifyEmail.module.css';

/**
 * Users without a verified e-mail may only resend the verification e-mail and see their own profile (backend rule);
 * everything else stays closed until they verify.
 */
export function VerifyEmail({ subject }: { subject: string }) {
  const { t } = useTranslation();
  const auth = useAuth();
  const dispatch = useAppDispatch();
  const profile = api.useOwnProfileQuery();
  const [resend, resendState] = api.useResendVerificationMutation();
  const [startSession, sessionState] = api.useStartSessionMutation();
  const [stillUnverified, setStillUnverified] = useState(false);

  async function checkAgain() {
    const session = await startSession().unwrap();
    dispatch(sessionStarted({ subject, userAccountId: session.userAccountId, emailStatus: session.emailStatus }));
    setStillUnverified(session.emailStatus !== 'VERIFIED');
  }

  return (
    <main className={styles.gate}>
      <div className={cx(ui.card, styles.card)}>
        <span className={styles.icon}>
          <MailCheck size={28} aria-hidden="true" />
        </span>
        <h1>{t('verify.title')}</h1>
        <p>{t('verify.body')}</p>
        {profile.data && (
          <p className={styles.profile}>
            <Avatar nicknameKey={profile.data.nicknameKey} size={48} />
            <span>{t('verify.yourNickname', { nickname: profile.data.nickname })}</span>
          </p>
        )}
        <div className={ui.actions}>
          <button type="button" className={ui.button} onClick={() => void checkAgain()} disabled={sessionState.isLoading}>
            {t('verify.checkAgain')}
          </button>
          <button type="button" className={cx(ui.button, ui.secondary)} onClick={() => void resend()} disabled={resendState.isLoading || resendState.isSuccess}>
            {resendState.isSuccess ? t('verify.sent') : t('verify.resend')}
          </button>
        </div>
        <div aria-live="polite">
          {stillUnverified && <p className={ui.hint}>{t('verify.notYet')}</p>}
          {resendState.isError && <p className={ui.error}>{t('verify.resendFailed')}</p>}
        </div>
        <button type="button" className={cx(ui.button, ui.quiet)} onClick={() => auth.logOut()}>
          {t('auth.logOut')}
        </button>
      </div>
    </main>
  );
}
