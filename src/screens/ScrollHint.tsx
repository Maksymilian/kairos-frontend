import { useTranslation } from 'react-i18next';
import { cx } from '../lib/cx';
import styles from './ScrollHint.module.css';

/**
 * Three shimmering chevrons at the bottom centre of a landing section: a link to the next one. The section must be
 * positioned (`position: relative`) and leave room for them in its bottom padding.
 */
export function ScrollHint({ to, onDark = false, className }: { to: string; onDark?: boolean; className?: string }) {
  const { t } = useTranslation();
  return (
    <a href={`#${to}`} className={cx(styles.hint, onDark && styles.onDark, className)} aria-label={t('landing.scrollDown')}>
      <span className={styles.chevron} />
      <span className={styles.chevron} />
      <span className={styles.chevron} />
    </a>
  );
}
