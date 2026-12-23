import { LogIn, UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import wordmark from '../assets/oryo-wordmark.png';
import { useAuth } from '../auth/auth-context';
import ui from '../components/ui.module.css';
import { cx } from '../lib/cx';
import styles from './Landing.module.css';
import { LandingStory, Wavelength } from './LandingStory';
import { ScrollHint } from './ScrollHint';

/** One wave of the brand's landscape, drawn 100 units wider on each side so its sway never shows an edge. */
function Wave({ className, children }: { className: string | undefined; children: ReactNode }) {
  return (
    <svg className={cx(styles.wave, className)} viewBox="-100 0 1800 214" preserveAspectRatio="none" focusable="false">
      {children}
    </svg>
  );
}

/** The brand's waves (redrawn from the brand board), each layer swaying and swelling at its own pace. */
function Waves() {
  return (
    <div className={styles.waves} aria-hidden="true">
      <Wave className={styles.mist}>
        <defs>
          <linearGradient id="wave-mist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a9d8cf" />
            <stop offset="0.5" stopColor="#8ccac1" />
            <stop offset="1" stopColor="#93d0c7" />
          </linearGradient>
          <linearGradient id="wave-mist-rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.4" stopColor="#fff" stopOpacity="0.7" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M-100,40 C-20,10 60,-4 140,0 C240,6 330,44 460,110 C540,150 600,190 660,214 L-100,214 Z" fill="url(#wave-mist)" />
        <path d="M-100,40 C-20,10 60,-4 140,0 C240,6 330,44 460,110" fill="none" stroke="url(#wave-mist-rim)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </Wave>
      <Wave className={styles.aqua}>
        <defs>
          <linearGradient id="wave-aqua" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#b9e6de" />
            <stop offset="0.55" stopColor="#a6d9d1" />
            <stop offset="1" stopColor="#f1e6c3" />
          </linearGradient>
        </defs>
        <path d="M500,214 C580,132 680,90 790,86 C900,82 990,116 1120,176 L1120,214 Z" fill="url(#wave-aqua)" />
        <path d="M520,190 C590,128 680,90 790,86 C900,82 990,116 1120,176" fill="none" stroke="url(#wave-mist-rim)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </Wave>
      <Wave className={styles.sun}>
        <defs>
          <linearGradient id="wave-sun" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffe7b8" stopOpacity="0.6" />
            <stop offset="0.3" stopColor="#f8d792" />
            <stop offset="0.7" stopColor="#ffc96a" />
            <stop offset="1" stopColor="#ffdc94" />
          </linearGradient>
          <linearGradient id="wave-sun-light" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M840,200 C1000,156 1150,104 1300,56 C1420,20 1520,0 1700,8 L1700,214 L840,214 Z" fill="url(#wave-sun)" />
        <path d="M840,200 C1000,156 1150,104 1300,56 C1420,20 1520,0 1700,8 L1700,214 L840,214 Z" fill="url(#wave-sun-light)" />
      </Wave>
      <Wave className={styles.teal}>
        <defs>
          <linearGradient id="wave-teal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#05747a" />
            <stop offset="0.45" stopColor="#1b9599" />
            <stop offset="1" stopColor="#5cc0b8" />
          </linearGradient>
        </defs>
        <path
          d="M-100,176 C0,136 120,92 260,84 C380,77 470,92 560,120 C680,156 800,184 920,192 C990,197 1050,205 1110,214 L-100,214 Z"
          fill="url(#wave-teal)"
        />
        <path
          d="M-100,176 C0,136 120,92 260,84 C380,77 470,92 560,120 C680,156 800,184 920,192"
          fill="none"
          stroke="url(#wave-mist-rim)"
          strokeWidth="2"
          opacity="0.6"
          vectorEffect="non-scaling-stroke"
        />
      </Wave>
      <Wave className={styles.deep}>
        <defs>
          <linearGradient id="wave-deep" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a9389" />
            <stop offset="0.45" stopColor="#0a6a6e" />
            <stop offset="1" stopColor="#004a4f" />
          </linearGradient>
          <linearGradient id="wave-deep-rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff4cf" stopOpacity="0" />
            <stop offset="0.6" stopColor="#fff4cf" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff4cf" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <path d="M900,214 C1060,192 1160,164 1270,124 C1380,84 1470,56 1700,42 L1700,214 Z" fill="url(#wave-deep)" />
        <path
          d="M900,214 C1060,192 1160,164 1270,124 C1380,84 1470,56 1700,42"
          fill="none"
          stroke="url(#wave-deep-rim)"
          strokeWidth="2.5"
          opacity="0.5"
          vectorEffect="non-scaling-stroke"
        />
      </Wave>
      <Wave className={styles.shore}>
        <path d="M-100,214 L-100,200 C120,188 380,186 640,198 C860,208 1080,209 1300,200 C1460,193 1580,190 1700,192 L1700,214 Z" fill="#004d4b" />
      </Wave>
    </div>
  );
}

/** The page for visitors: what Oryo is and how it works, log in or create an account (Auth0, PKCE). */
export function Landing() {
  const { t } = useTranslation();
  const auth = useAuth();
  return (
    <main className={styles.landing}>
      <div className={styles.screen}>
        <header className={styles.bar}>
          <img src={wordmark} alt="Oryo" className={styles.logo} />
        </header>
        <div className={styles.sky}>
          <Waves />
          <div className={styles.panel}>
            {auth.status === 'misconfigured' ? (
              <p className={ui.error} role="alert">
                {auth.error}
              </p>
            ) : (
              <>
                <button type="button" className={cx(ui.button, ui.sun, styles.cta)} onClick={() => auth.logIn()}>
                  <LogIn size={20} aria-hidden="true" />
                  {t('auth.logIn')}
                </button>
                <button type="button" className={cx(ui.button, ui.sun, styles.cta)} onClick={() => auth.logIn(true)}>
                  <UserPlus size={20} aria-hidden="true" />
                  {t('auth.signUp')}
                </button>
              </>
            )}
            {auth.error && auth.status !== 'misconfigured' && (
              <p className={cx(ui.error, styles.notice)} role="alert">
                {t('auth.failed')}
              </p>
            )}
          </div>
        </div>
        <Wavelength />
        <ScrollHint to="how" onDark className={styles.scrollHint} />
      </div>
      <LandingStory />
    </main>
  );
}
