import { Plus, UserRound } from 'lucide-react';
import { useAppSelector } from '../store/store';
import { Avatar } from './Avatar';
import styles from './Seats.module.css';

// More seats than this collapse into "+N", so a happening for 40 still fits a phone.
const MAX_SHOWN = 8;

function Face({ accountId, size }: { accountId: string; size: number }) {
  const nicknameKey = useAppSelector((state) => state.nicknames.byAccount[accountId]?.nicknameKey);
  return <Avatar nicknameKey={nicknameKey} size={size} className={styles.face} />;
}

/**
 * The places of a happening as seats: people whose nicknames are known, other taken places, and free places as open
 * sunshine seats. Decorative: the occupancy is always also given in words.
 */
export function Seats({ capacity, occupied, people = [], size = 40 }: { capacity: number; occupied: number; people?: readonly string[]; size?: number }) {
  const known = people.slice(0, Math.min(occupied, MAX_SHOWN));
  const taken = Math.max(0, Math.min(occupied, MAX_SHOWN) - known.length);
  const free = Math.max(0, Math.min(capacity, MAX_SHOWN) - known.length - taken);
  const hidden = capacity - known.length - taken - free;
  const box = { width: size, height: size };
  return (
    <span className={styles.seats} aria-hidden="true">
      {known.map((accountId) => (
        <Face key={accountId} accountId={accountId} size={size} />
      ))}
      {Array.from({ length: taken }, (_, i) => (
        <span key={`taken-${i}`} className={styles.taken} style={box}>
          <UserRound size={size * 0.45} />
        </span>
      ))}
      {Array.from({ length: free }, (_, i) => (
        <span key={`free-${i}`} className={styles.free} style={box}>
          <Plus size={size * 0.45} strokeWidth={2.5} />
        </span>
      ))}
      {hidden > 0 && <span className={styles.more}>+{hidden}</span>}
    </span>
  );
}
