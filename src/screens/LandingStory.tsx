import { Check, Clock, Handshake, MailCheck, MapPin, MapPinned, Plus, Search, UserMinus, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/auth-context';
import avatarStyles from '../components/Avatar.module.css';
import { CategoryIcon } from '../components/CategoryIcon';
import { SlotsBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { useCatalogText } from '../i18n/catalog-text';
import { locale } from '../i18n/i18n';
import { cx } from '../lib/cx';
import styles from './LandingStory.module.css';
import { ScrollHint } from './ScrollHint';

// Real avatars of real catalog nicknames (copied from the backend's generated set, see src/assets/avatars/README.md).
const FACES = import.meta.glob<string>('../assets/avatars/*.webp', { eager: true, import: 'default' });

interface Nickname {
  readonly key: string;
  readonly nickname: string;
}

const ALREADY_IN: readonly Nickname[] = [
  { key: 'n0010', nickname: 'SkaczącyLis' },
  { key: 'n0005', nickname: 'GadatliwyKot' },
  { key: 'n0003', nickname: 'WesołyPingwin' },
];

const CROWD: readonly Nickname[] = [
  { key: 'n0003', nickname: 'WesołyPingwin' },
  { key: 'n0008', nickname: 'TańczącyChomik' },
  { key: 'n0010', nickname: 'SkaczącyLis' },
  { key: 'n0026', nickname: 'CiekawskiŻółw' },
  { key: 'n0005', nickname: 'GadatliwyKot' },
  { key: 'n0031', nickname: 'OkrągłyMotyl' },
  { key: 'n0002', nickname: 'ZaspanyBorsuk' },
  { key: 'n0009', nickname: 'ŚpiewającyKrólik' },
  { key: 'n0004', nickname: 'PuszystyJeż' },
];

const STEPS = [
  { key: 'look', Icon: Search },
  { key: 'join', Icon: Plus },
  { key: 'meet', Icon: Handshake },
] as const;

const CATEGORIES = [
  'SPORT',
  'GAMES_AND_ENTERTAINMENT',
  'FOOD_AND_DRINK',
  'OUTDOOR_AND_RECREATION',
  'LANGUAGES',
  'DANCE',
  'MUSIC',
  'CULTURE_AND_ART',
  'HEALTH_AND_RELAXATION',
  'PHOTOGRAPHY_AND_FILM',
  'TECHNOLOGY_AND_IT',
  'VOLUNTEERING_AND_ECOLOGY',
];

/** A nickname's avatar, still with reduced motion. Decorative: the nickname is shown or said next to it. */
function Face({ nicknameKey, size }: { nicknameKey: string; size: number }) {
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={FACES[`../assets/avatars/${nicknameKey}-still.webp`]} />
      <img src={FACES[`../assets/avatars/${nicknameKey}.webp`]} alt="" width={size} height={size} loading="lazy" className={cx(avatarStyles.avatar, styles.face)} />
    </picture>
  );
}

/** A nickname that may wrap only between its two words (WesołyPingwin → Wesoły / Pingwin). */
function NicknameText({ nickname }: { nickname: string }) {
  const noun = nickname.search(/(?<=\p{Ll})\p{Lu}/u);
  if (noun < 0) return nickname;
  return (
    <>
      {nickname.slice(0, noun)}
      <wbr />
      {nickname.slice(noun)}
    </>
  );
}

/** A happening as the app shows it, with three people in and one place open. Labelled as an example: no fake activity. */
function ExampleHappening() {
  const { t } = useTranslation();
  const text = useCatalogText();
  const names = new Intl.ListFormat(locale(), { type: 'conjunction' }).format(ALREADY_IN.map(({ nickname }) => nickname));
  return (
    <figure className={styles.example}>
      <div className={styles.exampleCard}>
        <div className={styles.exampleHead}>
          <span className={styles.exampleIcon}>
            <CategoryIcon categoryId="SPORT" size={22} />
          </span>
          <span className={styles.exampleTitle}>{t('landing.example.title')}</span>
          <span className={styles.exampleBadge}>
            <SlotsBadge available={1} />
          </span>
          <span className={styles.exampleMeta}>
            <span>{text.activityType('PADEL')}</span>
            <span className={styles.metaItem}>
              <Clock size={14} aria-hidden="true" />
              {t('landing.example.time')}
            </span>
            <span className={styles.metaItem}>
              <MapPin size={14} aria-hidden="true" />
              {t('landing.example.distance')}
            </span>
          </span>
        </div>
        <div className={styles.seats}>
          <span className={styles.facepile}>
            {ALREADY_IN.map(({ key }) => (
              <Face key={key} nicknameKey={key} size={56} />
            ))}
          </span>
          <span className={styles.openSeat} aria-hidden="true">
            <Plus size={22} strokeWidth={2.5} />
          </span>
          <span className={styles.yourPlace}>{t('landing.example.yourPlace')}</span>
        </div>
        <p className={styles.alreadyIn}>{t('landing.example.alreadyIn', { names })}</p>
      </div>
      <figcaption className={styles.exampleCaption}>{t('landing.example.caption')}</figcaption>
    </figure>
  );
}

/** A full happening losing one participant and filling the place again: the replacement Oryo is built around. */
function Replacement() {
  const { t } = useTranslation();
  return (
    <div className={styles.replacement} aria-hidden="true">
      <div className={styles.replacementSeats}>
        {['n0026', 'n0009', 'n0031'].map((key) => (
          <Face key={key} nicknameKey={key} size={64} />
        ))}
        <span className={styles.swapSeat}>
          <span className={styles.swapEmpty} />
          <span className={cx(styles.swapFace, styles.first)}>
            <Face nicknameKey="n0006" size={64} />
          </span>
          <span className={cx(styles.swapFace, styles.second)}>
            <Face nicknameKey="n0004" size={64} />
          </span>
        </span>
      </div>
      <p className={styles.swapCaptions}>
        <span className={cx(styles.swapCaption, styles.withdrew)}>
          <UserMinus size={18} />
          {t('landing.organize.withdrew')}
        </span>
        <span className={cx(styles.swapCaption, styles.filled)}>
          <UserPlus size={18} />
          {t('landing.organize.filled')}
        </span>
      </p>
    </div>
  );
}

/** The landing page's first section, right under the waves: what a happening is, shown on an example. */
export function Wavelength() {
  const { t } = useTranslation();
  return (
    <section className={cx(styles.section, styles.dark, styles.underWaves)} aria-labelledby="wavelength-title">
      <div className={cx(styles.inner, styles.split)}>
        <div className={styles.copy}>
          <h1 id="wavelength-title" className={styles.title}>
            {t('landing.wavelength.title')}
          </h1>
          <p className={styles.lead}>{t('landing.wavelength.text')}</p>
        </div>
        <ExampleHappening />
      </div>
    </section>
  );
}

/** The rest of the landing page: how it works, organising, privacy, and the invitation to join. */
export function LandingStory() {
  const { t } = useTranslation();
  const auth = useAuth();
  const text = useCatalogText();
  return (
    <>
      <section id="how" className={cx(styles.section, styles.hinted)} aria-labelledby="how-title">
        <div className={styles.inner}>
          <h2 id="how-title" className={cx(styles.title, styles.centered)}>
            {t('landing.how.title')}
          </h2>
          <ol className={styles.journey}>
            {STEPS.map(({ key, Icon }) => (
              <li key={key} className={styles.step}>
                <span className={styles.stepIcon}>
                  <Icon size={24} aria-hidden="true" />
                </span>
                <h3 className={styles.stepTitle}>{t(`landing.how.${key}.title`)}</h3>
                <p className={styles.stepText}>{t(`landing.how.${key}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
        <ScrollHint to="organize" />
      </section>

      <section id="organize" className={cx(styles.section, styles.mist, styles.hinted)} aria-labelledby="organize-title">
        <div className={cx(styles.inner, styles.split, styles.visualFirst)}>
          <div className={styles.copy}>
            <h2 id="organize-title" className={styles.title}>
              {t('landing.organize.title')}
            </h2>
            <p className={styles.lead}>{t('landing.organize.text')}</p>
            <ul className={styles.points}>
              {(['places', 'approval', 'drafts'] as const).map((key) => (
                <li key={key}>
                  <span className={styles.pointIcon}>
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {t(`landing.organize.${key}`)}
                </li>
              ))}
            </ul>
          </div>
          <Replacement />
        </div>
        <ScrollHint to="nickname" />
      </section>

      <section id="nickname" className={cx(styles.section, styles.hinted)} aria-labelledby="nickname-title">
        <div className={cx(styles.inner, styles.split)}>
          <div className={styles.copy}>
            <h2 id="nickname-title" className={styles.title}>
              {t('landing.nickname.title')}
            </h2>
            <p className={styles.lead}>{t('landing.nickname.text')}</p>
            <ul className={styles.points}>
              {[
                { key: 'verified', Icon: MailCheck },
                { key: 'location', Icon: MapPinned },
              ].map(({ key, Icon }) => (
                <li key={key}>
                  <span className={styles.pointIcon}>
                    <Icon size={16} strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  {t(`landing.nickname.${key}`)}
                </li>
              ))}
            </ul>
          </div>
          <figure className={styles.crowd}>
            <ul className={styles.crowdList}>
              {CROWD.map(({ key, nickname }) => (
                <li key={key} className={styles.crowdItem}>
                  <Face nicknameKey={key} size={72} />
                  <span className={styles.crowdName}>
                    <NicknameText nickname={nickname} />
                  </span>
                </li>
              ))}
            </ul>
            <figcaption className={styles.crowdCaption}>{t('landing.nickname.caption')}</figcaption>
          </figure>
        </div>
        <ScrollHint to="closing" />
      </section>

      <section id="closing" className={cx(styles.section, styles.dark, styles.closing)} aria-labelledby="closing-title">
        <div className={styles.inner}>
          <h2 id="closing-title" className={cx(styles.title, styles.centered)}>
            {t('landing.closing.title')}
          </h2>
          <p className={cx(styles.lead, styles.centered)}>{t('landing.closing.text')}</p>
          <ul className={styles.categories}>
            {CATEGORIES.map((code) => (
              <li key={code} className={styles.category}>
                <CategoryIcon categoryId={code} size={18} />
                {text.category(code)}
              </li>
            ))}
          </ul>
          <div className={styles.finale}>
            <p className={styles.finaleTagline}>{t('landing.tagline')}</p>
            {auth.status !== 'misconfigured' && (
              <div className={styles.finaleActions}>
                <button type="button" className={cx(ui.button, ui.sun)} onClick={() => auth.logIn(true)}>
                  {t('landing.closing.join')}
                </button>
                <button type="button" className={cx(ui.button, ui.onDark)} onClick={() => auth.logIn()}>
                  {t('landing.closing.haveAccount')}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
