import { useEffect, useMemo } from 'react';
import { apiRequest } from '../api/http';
import type { Nickname } from '../api/types';
import { nicknamesLoaded } from '../store/nicknames';
import { useAppDispatch, useAppSelector, type AppDispatch } from '../store/store';

const BATCH = 50;
const inFlight = new Set<string>();

async function fetchMissing(dispatch: AppDispatch, accountIds: readonly string[]): Promise<void> {
  const missing = accountIds.filter((id) => !inFlight.has(id));
  missing.forEach((id) => inFlight.add(id));
  try {
    for (let i = 0; i < missing.length; i += BATCH) {
      const batch = missing.slice(i, i + BATCH);
      const params = new URLSearchParams(batch.map((id) => ['accountIds', id]));
      dispatch(nicknamesLoaded(await apiRequest<Nickname[]>({ url: `/web/profiles/nicknames?${params}` })));
    }
  } catch {
    // Offline or refused: the names show once a later screen asks again.
  } finally {
    missing.forEach((id) => inFlight.delete(id));
  }
}

/** Returns the nicknames of these accounts, fetching unknown ones in batches; nicknames are kept for good. */
export function useNicknames(accountIds: readonly string[]) {
  const dispatch = useAppDispatch();
  const known = useAppSelector((state) => state.nicknames.byAccount);
  const key = [...new Set(accountIds)].sort().join(',');
  const missing = useMemo(() => (key ? key.split(',') : []).filter((id) => known[id] === undefined), [key, known]);

  useEffect(() => {
    if (missing.length > 0) void fetchMissing(dispatch, missing);
  }, [missing, dispatch]);

  return known;
}
