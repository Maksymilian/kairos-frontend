import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import { locationAnswered } from '../store/prefs';
import { persistor, useAppDispatch } from '../store/store';
import styles from './VerifyEmail.module.css';

/**
 * Right after login, once per device: asks whether Oryo may use the position, then lets the user in. The answer is
 * kept with the other preferences on this device; the position itself is not stored.
 */
export function LocationStep() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [asking, setAsking] = useState(false);

  function answer(value: 'granted' | 'declined') {
    dispatch(locationAnswered(value));
    // Saved at once, not after the usual delay, so a reload right after the answer doesn't ask again.
    void persistor.flush();
  }

  function allow() {
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        // Asks the browser to keep this device's data, the answer included, for good; it may decide not to.
        void navigator.storage?.persist?.().catch(() => false);
        answer('granted');
      },
      // Only a refusal counts as "no": a slow or missing fix still means the user agreed, and discovery tries again.
      (error) => answer(error.code === error.PERMISSION_DENIED ? 'declined' : 'granted'),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  return (
    <main className={styles.gate}>
      <div className={cx(ui.card, styles.card)}>
        <span className={styles.icon}>
          <LocateFixed size={28} aria-hidden="true" />
        </span>
        <h1>{t('location.title')}</h1>
        <p>{t('location.body')}</p>
        <p className={ui.hint}>{t('discover.locationPrivacy')}</p>
        <div className={ui.actions}>
          <button type="button" className={cx(ui.button, ui.sun)} onClick={allow} disabled={asking}>
            <LocateFixed size={18} aria-hidden="true" />
            {asking ? t('discover.locating') : t('discover.useLocation')}
          </button>
          <button type="button" className={cx(ui.button, ui.quiet)} onClick={() => answer('declined')}>
            {t('location.skip')}
          </button>
        </div>
      </div>
    </main>
  );
}
