import { useId, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { clampRadius, formatDistance, MAX_RADIUS_METERS, MIN_RADIUS_METERS, RADIUS_STEP_METERS } from '../lib/radius';
import styles from './RadiusSlider.module.css';
import { locale } from '../i18n/i18n';

/** The search radius the user chooses: any value from 500 m to 10 km in 100 m steps; arrow keys work too. */
export function RadiusSlider({ value, onChange }: { value: number; onChange: (meters: number) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const shown = formatDistance(value, locale());
  const filled = ((value - MIN_RADIUS_METERS) / (MAX_RADIUS_METERS - MIN_RADIUS_METERS)) * 100;
  return (
    <div className={styles.radius}>
      <div className={styles.top}>
        <label htmlFor={id} className={styles.label}>
          {t('discover.radius')}
        </label>
        <output htmlFor={id} className={styles.value}>
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={MIN_RADIUS_METERS}
        max={MAX_RADIUS_METERS}
        step={RADIUS_STEP_METERS}
        value={value}
        aria-valuetext={shown}
        style={{ '--filled': `${filled}%` } as CSSProperties}
        onChange={(event) => onChange(clampRadius(Number(event.target.value)))}
        className={styles.slider}
      />
      <div className={styles.ends} aria-hidden="true">
        <span>{formatDistance(MIN_RADIUS_METERS, locale())}</span>
        <span>{formatDistance(MAX_RADIUS_METERS, locale())}</span>
      </div>
    </div>
  );
}
