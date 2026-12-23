import { ApiError, NetworkError, type ApiRequest } from '../api/http';
import { AuthRequiredError } from '../auth/token';
import { LOCAL_ID_PREFIX, type Write } from './outbox';

/** What to do with a queued write after an attempt failed. */
export type FailureHandling = 'done' | 'conflict' | 'retry' | 'login';

// Answers meaning "this already happened", so a repeated write counts as sent (plan web-app §7).
const ALREADY_DONE: Partial<Record<Write['kind'], readonly string[]>> = {
  join: ['ALREADY_PARTICIPATING'],
  publish: ['NOTHING_TO_PUBLISH'],
  withdraw: ['INVALID_STATUS'],
  accept: ['INVALID_STATUS'],
  cancel: ['INVALID_STATUS'],
  complete: ['INVALID_STATUS'],
};

/** Decides how a failed attempt is handled: retry later, wait for a login, count as done, or report a conflict. */
export function handlingOf(write: Write, error: unknown): FailureHandling {
  if (error instanceof NetworkError) return 'retry';
  if (error instanceof AuthRequiredError) return 'login';
  if (!(error instanceof ApiError)) return 'retry';
  if (error.status >= 500 || error.status === 408 || error.status === 429 || error.code === 'VERSION_CONFLICT') return 'retry';
  if (error.code !== undefined && ALREADY_DONE[write.kind]?.includes(error.code)) return 'done';
  return 'conflict';
}

/** Resolves a happening id: a local id becomes the created one, or undefined while its create isn't sent. */
export function resolveHappeningId(id: string, createdIds: Readonly<Record<string, string>>): string | undefined {
  return id.startsWith(LOCAL_ID_PREFIX) ? createdIds[id.slice(LOCAL_ID_PREFIX.length)] : id;
}

/** Returns the HTTP request of a write, or undefined when its happening doesn't exist on the server (create failed). */
export function requestOf(write: Write, createdIds: Readonly<Record<string, string>>): ApiRequest | undefined {
  if (write.kind === 'create') {
    return { url: '/web/happenings', method: 'POST', body: write.change, headers: { 'Idempotency-Key': write.idempotencyKey } };
  }
  if (write.kind === 'languages') return { url: '/web/profiles/me', method: 'PATCH', body: { preferredLanguages: write.preferredLanguages } };
  const id = resolveHappeningId(write.happeningId, createdIds);
  if (id === undefined) return undefined;
  const base = `/web/happenings/${id}`;
  switch (write.kind) {
    case 'edit':
      return { url: base, method: 'PATCH', body: write.change };
    case 'publish':
      return { url: `${base}/publish`, method: 'POST' };
    case 'join':
      return { url: `${base}/meetings`, method: 'POST' };
    case 'withdraw':
      return { url: `${base}/meetings/me`, method: 'DELETE' };
    case 'accept':
      return { url: `${base}/meetings/${write.meetingId}/accept`, method: 'POST' };
    case 'cancel':
      return { url: `${base}/cancel`, method: 'POST' };
    case 'complete':
      return { url: `${base}/complete`, method: 'POST' };
    default:
      return undefined;
  }
}

/** Waits before the next attempt: 2 s, 4 s, 8 s … at most a minute. */
export function retryDelayMs(attempts: number): number {
  return Math.min(60_000, 2_000 * 2 ** Math.max(0, attempts - 1));
}
