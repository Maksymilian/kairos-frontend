import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { HappeningChange } from '../api/types';

/** Prefix of a happening id that exists only on this device until its queued create is sent. */
export const LOCAL_ID_PREFIX = 'local:';

/** A write the user made; queued and sent in order, also after being offline. Most change a happening. */
export type Write =
  | { readonly kind: 'create'; readonly localId: string; readonly idempotencyKey: string; readonly change: HappeningChange }
  | { readonly kind: 'edit'; readonly happeningId: string; readonly change: HappeningChange }
  | { readonly kind: 'publish'; readonly happeningId: string }
  | { readonly kind: 'join'; readonly happeningId: string }
  | { readonly kind: 'withdraw'; readonly happeningId: string }
  | { readonly kind: 'accept'; readonly happeningId: string; readonly meetingId: string }
  | { readonly kind: 'cancel'; readonly happeningId: string }
  | { readonly kind: 'complete'; readonly happeningId: string }
  | { readonly kind: 'languages'; readonly preferredLanguages: readonly string[] };

/** A queued write. `label` is what the user recognises it by (the happening's title). */
export interface OutboxItem {
  readonly id: string;
  readonly write: Write;
  readonly label: string;
  readonly createdAt: string;
  readonly attempts: number;
}

/** Something the user must know about a queued write that could not be done. */
export interface Notice {
  readonly id: string;
  readonly writeKind: Write['kind'];
  readonly label: string;
  /** The backend's reason, e.g. `HAPPENING_FULL`. */
  readonly code?: string;
}

/** The queue, the ids of happenings created from it, and whether sending waits for a new login. */
export interface OutboxState {
  readonly items: readonly OutboxItem[];
  readonly createdIds: Readonly<Record<string, string>>;
  readonly pausedForLogin: boolean;
  readonly notices: readonly Notice[];
}

const initialState: OutboxState = { items: [], createdIds: {}, pausedForLogin: false, notices: [] };

/** The happening id a write targets, if any. */
export function happeningIdOf(write: Write): string | undefined {
  if (write.kind === 'create') return `${LOCAL_ID_PREFIX}${write.localId}`;
  return 'happeningId' in write ? write.happeningId : undefined;
}

/** The offline write queue (plan web-app §7). Persisted, and belongs to the logged-in account. */
export const outboxSlice = createSlice({
  name: 'outbox',
  initialState,
  reducers: {
    writeQueued(state, action: PayloadAction<OutboxItem>) {
      return { ...state, items: [...state.items, action.payload] };
    },
    writeSent(state, action: PayloadAction<{ itemId: string; createdId?: string }>) {
      const item = state.items.find((candidate) => candidate.id === action.payload.itemId);
      const createdIds =
        item?.write.kind === 'create' && action.payload.createdId ? { ...state.createdIds, [item.write.localId]: action.payload.createdId } : state.createdIds;
      return { ...state, items: state.items.filter((candidate) => candidate.id !== action.payload.itemId), createdIds };
    },
    writeFailed(state, action: PayloadAction<{ itemId: string; code?: string }>) {
      const item = state.items.find((candidate) => candidate.id === action.payload.itemId);
      if (!item) return state;
      const notice: Notice = { id: item.id, writeKind: item.write.kind, label: item.label, code: action.payload.code };
      return { ...state, items: state.items.filter((candidate) => candidate.id !== item.id), notices: [...state.notices, notice] };
    },
    writeRetried(state, action: PayloadAction<string>) {
      return { ...state, items: state.items.map((item) => (item.id === action.payload ? { ...item, attempts: item.attempts + 1 } : item)) };
    },
    pausedForLogin(state) {
      return { ...state, pausedForLogin: true };
    },
    resumed(state) {
      return { ...state, pausedForLogin: false };
    },
    noticeDismissed(state, action: PayloadAction<string>) {
      return { ...state, notices: state.notices.filter((notice) => notice.id !== action.payload) };
    },
    outboxCleared() {
      return initialState;
    },
  },
});

export const { writeQueued, writeSent, writeFailed, writeRetried, pausedForLogin, resumed, noticeDismissed, outboxCleared } = outboxSlice.actions;
