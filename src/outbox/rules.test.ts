import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '../api/http';
import { AuthRequiredError } from '../auth/token';
import { handlingOf, requestOf, retryDelayMs } from './rules';

const conflict = (code: string, status = 409) => new ApiError(status, code, code);

describe('handlingOf', () => {
  it('retries when offline or when the server has trouble', () => {
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, new NetworkError())).toBe('retry');
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, new ApiError(503, undefined, 'down'))).toBe('retry');
    expect(handlingOf({ kind: 'edit', happeningId: 'g1', change: {} }, conflict('VERSION_CONFLICT'))).toBe('retry');
  });

  it('waits for a new login on 401', () => {
    expect(handlingOf({ kind: 'publish', happeningId: 'g1' }, new AuthRequiredError())).toBe('login');
  });

  it('counts "already done" answers as sent', () => {
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, conflict('ALREADY_PARTICIPATING'))).toBe('done');
    expect(handlingOf({ kind: 'publish', happeningId: 'g1' }, conflict('NOTHING_TO_PUBLISH'))).toBe('done');
    expect(handlingOf({ kind: 'withdraw', happeningId: 'g1' }, conflict('INVALID_STATUS'))).toBe('done');
  });

  it('reports real conflicts', () => {
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, conflict('HAPPENING_FULL'))).toBe('conflict');
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, conflict('JOINING_DEADLINE_PASSED'))).toBe('conflict');
    expect(handlingOf({ kind: 'create', localId: 'l', idempotencyKey: 'k', change: {} }, conflict('INVALID_CONTENT', 400))).toBe('conflict');
    // INVALID_STATUS means "done" only for writes that may be repeated.
    expect(handlingOf({ kind: 'join', happeningId: 'g1' }, conflict('INVALID_STATUS'))).toBe('conflict');
  });
});

describe('requestOf', () => {
  it('sends creates with their idempotency key', () => {
    expect(requestOf({ kind: 'create', localId: 'l1', idempotencyKey: 'key-1', change: { title: 'Padel' } }, {})).toEqual({
      url: '/web/happenings',
      method: 'POST',
      body: { title: 'Padel' },
      headers: { 'Idempotency-Key': 'key-1' },
    });
  });

  it('waits for the id of a happening created from the queue', () => {
    expect(requestOf({ kind: 'publish', happeningId: 'local:l1' }, {})).toBeUndefined();
    expect(requestOf({ kind: 'publish', happeningId: 'local:l1' }, { l1: 'g9' })).toEqual({ url: '/web/happenings/g9/publish', method: 'POST' });
  });

  it('maps each write to its route', () => {
    expect(requestOf({ kind: 'withdraw', happeningId: 'g1' }, {})).toEqual({ url: '/web/happenings/g1/meetings/me', method: 'DELETE' });
    expect(requestOf({ kind: 'accept', happeningId: 'g1', meetingId: 'p1' }, {})).toEqual({ url: '/web/happenings/g1/meetings/p1/accept', method: 'POST' });
  });
});

describe('retryDelayMs', () => {
  it('backs off up to a minute', () => {
    expect([1, 2, 3, 10].map(retryDelayMs)).toEqual([2_000, 4_000, 8_000, 60_000]);
  });
});
