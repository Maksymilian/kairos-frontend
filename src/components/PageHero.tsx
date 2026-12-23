import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import styles from './PageHero.module.css';

/**
 * The top of a screen: a deep-teal band holding its title and key facts, ending in the brand's wave (the landing
 * page's shore, with the teal-to-sunshine line beneath it).
 */
export function PageHero({ children, className, wide = false }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <header className={cx(styles.hero, className)}>
      <div className={styles.band}>
        <div className={cx(styles.inner, wide && styles.wide)}>{children}</div>
      </div>
      <svg className={styles.wave} viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="hero-wave-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#009e98" />
            <stop offset="0.55" stopColor="#7fc6a4" />
            <stop offset="1" stopColor="#ffc629" />
          </linearGradient>
        </defs>
        <path d="M0,0 H1440 V26 C1210,40 980,40 740,31 C500,22 250,20 0,30 Z" fill="url(#hero-wave-line)" />
        <path d="M0,0 H1440 V20 C1210,34 980,34 740,25 C500,16 250,14 0,24 Z" fill="currentColor" />
      </svg>
    </header>
  );
}
