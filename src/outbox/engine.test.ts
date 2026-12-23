import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setTokenGetter } from '../auth/token';
import { createStore } from '../store/store';
import { drainOutbox, submitWrite } from './engine';

function reply(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('outbox engine', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setTokenGetter(async () => 'token');
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenGetter(undefined);
  });

  it('sends a write at once when online', async () => {
    const store = createStore();
    fetchMock.mockResolvedValueOnce(reply(201, { id: 'p1', status: 'JOINED' }));
    const outcome = await store.dispatch(submitWrite({ kind: 'join', happeningId: 'g1' }, 'Padel'));
    expect(outcome).toEqual({ status: 'sent', data: { id: 'p1', status: 'JOINED' } });
    expect(fetchMock).toHaveBeenCalledWith('/web/happenings/g1/meetings', expect.objectContaining({ method: 'POST' }));
    expect(store.getState().outbox.items).toEqual([]);
  });

  it('keeps writes queued without a connection and sends them in order later', async () => {
    const store = createStore();
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const create = await store.dispatch(submitWrite({ kind: 'create', localId: 'l1', idempotencyKey: 'k1', change: { title: 'Padel' } }, 'Padel'));
    const publish = await store.dispatch(submitWrite({ kind: 'publish', happeningId: 'local:l1' }, 'Padel'));
    expect(create).toEqual({ status: 'queued' });
    expect(publish).toEqual({ status: 'queued' });
    expect(store.getState().outbox.items.map((item) => item.write.kind)).toEqual(['create', 'publish']);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(reply(201, { id: 'g7' })).mockResolvedValueOnce(reply(200, { id: 'g7', status: 'OPEN' }));
    await store.dispatch(drainOutbox());
    expect(fetchMock.mock.calls.map(([url, init]) => [url, (init as RequestInit).method])).toEqual([
      ['/web/happenings', 'POST'],
      ['/web/happenings/g7/publish', 'POST'],
    ]);
    const [, firstInit] = fetchMock.mock.calls[0] ?? [];
    expect((firstInit as RequestInit).headers).toMatchObject({ 'Idempotency-Key': 'k1' });
    expect(store.getState().outbox.items).toEqual([]);
  });

  it('counts "already done" as sent and turns real conflicts into a notice', async () => {
    const store = createStore();
    fetchMock.mockResolvedValueOnce(reply(409, { error: 'ALREADY_PARTICIPATING' }));
    expect(await store.dispatch(submitWrite({ kind: 'join', happeningId: 'g1' }, 'Padel'))).toEqual({ status: 'sent', data: undefined });
    fetchMock.mockResolvedValueOnce(reply(409, { error: 'HAPPENING_FULL', message: 'full' }));
    const outcome = await store.dispatch(submitWrite({ kind: 'join', happeningId: 'g2' }, 'Squash'));
    expect(outcome).toMatchObject({ status: 'failed', failure: { code: 'HAPPENING_FULL' } });
    expect(store.getState().outbox.notices).toEqual([expect.objectContaining({ writeKind: 'join', label: 'Squash', code: 'HAPPENING_FULL' })]);
  });

  it('pauses until the next login on 401', async () => {
    const store = createStore();
    fetchMock.mockResolvedValueOnce(reply(401, { message: 'Unauthorized' }));
    expect(await store.dispatch(submitWrite({ kind: 'cancel', happeningId: 'g1' }, 'Padel'))).toEqual({ status: 'queued' });
    expect(store.getState().outbox).toMatchObject({ pausedForLogin: true, items: [expect.objectContaining({ write: { kind: 'cancel', happeningId: 'g1' } })] });
  });
});
