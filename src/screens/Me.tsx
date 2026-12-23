import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/api';
import { useAuth } from '../auth/auth-context';
import { Avatar } from '../components/Avatar';
import { PageHero } from '../components/PageHero';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { LANGUAGES, rankFirst, type Language } from '../lib/language';
import { submitWrite } from '../outbox/engine';
import { outboxCleared } from '../outbox/outbox';
import { persistor, useAppDispatch, useAppSelector } from '../store/store';
import { sessionEnded } from '../store/session';
import styles from './Me.module.css';

// Each language is named in itself, so it can be found whichever one is on.
const LANGUAGE_NAMES: Record<Language, string> = { pl: 'Polski', en: 'English' };

/** The own profile and settings: avatar, nickname, reputation, interface language, logout. */
export function Me() {
  const { t, i18n } = useTranslation();
  const auth = useAuth();
  const dispatch = useAppDispatch();
  const profile = api.useOwnProfileQuery();
  const reputation = api.useOwnReputationQuery();
  const queued = useAppSelector((state) => state.outbox.items.length);
  const [confirming, setConfirming] = useState(false);

  function chooseLanguage(language: Language) {
    if (!profile.data) return;
    const preferredLanguages = rankFirst(language, profile.data.preferredLanguages);
    void i18n.changeLanguage(language);
    // Shown at once; the outbox saves it in the account's preferences, also after being offline.
    dispatch(api.util.updateQueryData('ownProfile', undefined, (draft) => ({ ...draft, preferredLanguages })));
    void dispatch(submitWrite({ kind: 'languages', preferredLanguages }, LANGUAGE_NAMES[language]));
  }

  async function logOut() {
    // The queue and the cached data belong to this account; they don't stay on the device after logout.
    dispatch(outboxCleared());
    dispatch(api.util.resetApiState());
    dispatch(sessionEnded());
    await persistor.flush();
    auth.logOut();
  }

  return (
    <>
      <PageHero>
        <h1 className="visually-hidden">{t('me.title')}</h1>
        <section className={styles.profile} aria-label={t('me.title')}>
          <Avatar nicknameKey={profile.data?.nicknameKey} size={112} className={styles.avatar} />
          <div className={styles.text}>
            <p className={styles.nickname}>{profile.data?.nickname ?? '…'}</p>
            <p>{t('me.nicknameNote')}</p>
            {reputation.data && (
              <div className={styles.reputation}>
                <p>
                  <strong className={styles.points}>{reputation.data.points}</strong> {t('me.reputation', { max: reputation.data.max })}
                </p>
                <span className={styles.meter} aria-hidden="true">
                  <span style={{ width: `${Math.min(100, (reputation.data.points / Math.max(1, reputation.data.max)) * 100)}%` }} />
                </span>
              </div>
            )}
          </div>
        </section>
      </PageHero>
      <div className={ui.page}>
        <section className={cx(ui.card, ui.stack)} aria-labelledby="language-title">
          <h2 id="language-title">{t('me.language')}</h2>
          <div className={styles.languages} role="radiogroup" aria-labelledby="language-title">
            {LANGUAGES.map((language) => (
              <label key={language} className={styles.language} lang={language}>
                <input
                  type="radio"
                  name="language"
                  value={language}
                  checked={i18n.language === language}
                  disabled={!profile.data}
                  onChange={() => chooseLanguage(language)}
                />
                {LANGUAGE_NAMES[language]}
              </label>
            ))}
          </div>
          <p className={ui.muted}>{t('me.languageNote')}</p>
        </section>

        {!confirming ? (
          <button
            type="button"
            className={cx(ui.button, ui.secondary, styles.logout)}
            onClick={() => (queued > 0 ? setConfirming(true) : void logOut())}
          >
            <LogOut size={18} aria-hidden="true" />
            {t('auth.logOut')}
          </button>
        ) : (
          <div className={cx(ui.card, styles.confirm)} role="group" aria-label={t('auth.logOut')}>
            <p>{t('me.logoutQueued', { count: queued })}</p>
            <div className={ui.actions}>
              <button type="button" className={cx(ui.button, ui.danger)} onClick={() => void logOut()}>
                {t('me.logoutAnyway')}
              </button>
              <button type="button" className={cx(ui.button, ui.quiet)} onClick={() => setConfirming(false)}>
                {t('me.stay')}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
