import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../store/store';
import { Avatar } from './Avatar';
import styles from './Person.module.css';

/** Someone shown by avatar and nickname. The nickname must already be loaded (useNicknames) or it shows a placeholder. */
export function Person({ accountId, note, size = 40 }: { accountId: string; note?: string; size?: number }) {
  const { t } = useTranslation();
  const nickname = useAppSelector((state) => state.nicknames.byAccount[accountId]);
  return (
    <span className={styles.person}>
      <Avatar nicknameKey={nickname?.nicknameKey} size={size} />
      <span className={styles.text}>
        <span className={styles.name}>{nickname?.nickname ?? t('person.unknown')}</span>
        {note && <span className={styles.note}>{note}</span>}
      </span>
    </span>
  );
}
