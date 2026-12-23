import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { api, toFailure, type ApiFailure } from '../api/api';
import { ApiError, apiRequest } from '../api/http';
import type { Happening } from '../api/types';
import { newId } from '../lib/ids';
import type { RootState } from '../store/store';
import { happeningIdOf, pausedForLogin, writeFailed, writeQueued, writeRetried, writeSent, type Write } from './outbox';
import { handlingOf, requestOf, resolveHappeningId, retryDelayMs } from './rules';

/** What became of a write right after the user made it. */
export type WriteOutcome =
  | { readonly status: 'sent'; readonly data: unknown }
  | { readonly status: 'queued' }
  | { readonly status: 'failed'; readonly failure: ApiFailure; readonly details: readonly string[] };

type Thunk<T> = ThunkAction<T, RootState, unknown, UnknownAction>;

const settle = new Map<string, (outcome: WriteOutcome) => void>();
let draining = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

/** Queues a write and sends the queue; resolves once this write is sent, failed, or left queued (offline). */
export function submitWrite(write: Write, label: string): Thunk<Promise<WriteOutcome>> {
  return (dispatch) => {
    const id = newId();
    const outcome = new Promise<WriteOutcome>((resolve) => settle.set(id, resolve));
    dispatch(writeQueued({ id, write, label, createdAt: new Date().toISOString(), attempts: 0 }));
    void dispatch(drainOutbox());
    return outcome;
  };
}

/** Sends queued writes in order, one at a time, while online and logged in (plan web-app §7). */
export function drainOutbox(): Thunk<Promise<void>> {
  return async (dispatch, getState) => {
    if (draining) return;
    draining = true;
    try {
      for (;;) {
        const { items, createdIds, pausedForLogin: paused } = getState().outbox;
        const item = items[0];
        if (item === undefined) return;
        if (paused || !navigator.onLine) {
          for (const queued of items) resolveOutcome(queued.id, { status: 'queued' });
          return;
        }
        const request = requestOf(item.write, createdIds);
        if (request === undefined) {
          // Its happening was never created (the create failed), so this write can't be done either.
          dispatch(writeFailed({ itemId: item.id, code: 'HAPPENING_NOT_CREATED' }));
          resolveOutcome(item.id, { status: 'failed', failure: { kind: 'api', message: 'Happening not created' }, details: [] });
          continue;
        }
        try {
          const data = await apiRequest<unknown>(request);
          const createdId = item.write.kind === 'create' ? (data as Happening).id : undefined;
          dispatch(writeSent({ itemId: item.id, createdId }));
          dispatch(api.util.invalidateTags(tagsAfter(item.write, createdId ?? resolveHappeningId(happeningIdOf(item.write) ?? '', createdIds))));
          resolveOutcome(item.id, { status: 'sent', data });
        } catch (error: unknown) {
          const handling = handlingOf(item.write, error);
          if (handling === 'done') {
            dispatch(writeSent({ itemId: item.id }));
            dispatch(api.util.invalidateTags(tagsAfter(item.write, resolveHappeningId(happeningIdOf(item.write) ?? '', createdIds))));
            resolveOutcome(item.id, { status: 'sent', data: undefined });
            continue;
          }
          if (handling === 'conflict') {
            const failure = toFailure(error);
            dispatch(writeFailed({ itemId: item.id, code: failure.code ?? (failure.status === 404 ? 'NOT_FOUND' : undefined) }));
            dispatch(api.util.invalidateTags(tagsAfter(item.write, resolveHappeningId(happeningIdOf(item.write) ?? '', createdIds))));
            resolveOutcome(item.id, { status: 'failed', failure, details: error instanceof ApiError ? error.details : [] });
            continue;
          }
          if (handling === 'login') dispatch(pausedForLogin());
          else {
            dispatch(writeRetried(item.id));
            scheduleRetry(dispatch, item.attempts + 1);
          }
          for (const queued of getState().outbox.items) resolveOutcome(queued.id, { status: 'queued' });
          return;
        }
      }
    } finally {
      draining = false;
    }
  };
}

function resolveOutcome(itemId: string, outcome: WriteOutcome): void {
  settle.get(itemId)?.(outcome);
  settle.delete(itemId);
}

function scheduleRetry(dispatch: (thunk: Thunk<Promise<void>>) => unknown, attempts: number): void {
  if (retryTimer !== undefined) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void dispatch(drainOutbox());
  }, retryDelayMs(attempts));
}

// The cached reads a write changes, so they are fetched again (also after a conflict, which undoes what the UI showed).
function tagsAfter(write: Write, happeningId: string | undefined) {
  const id = happeningId ?? '';
  switch (write.kind) {
    case 'create':
      return ['MyHappenings' as const];
    case 'edit':
      return [{ type: 'Draft' as const, id }, { type: 'Happening' as const, id }, 'MyHappenings' as const];
    case 'join':
    case 'withdraw':
      return [{ type: 'Happening' as const, id }, { type: 'Participants' as const, id }, 'MyMeetings' as const, 'Nearby' as const];
    case 'accept':
      return [{ type: 'Requests' as const, id }, { type: 'Participants' as const, id }, { type: 'Happening' as const, id }];
    case 'languages':
      return ['Profile' as const];
    default:
      return [
        { type: 'Happening' as const, id },
        { type: 'Draft' as const, id },
        { type: 'Versions' as const, id },
        { type: 'Requests' as const, id },
        'MyHappenings' as const,
        'Nearby' as const,
      ];
  }
}
