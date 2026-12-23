import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import { REHYDRATE } from 'redux-persist';
import { AuthRequiredError } from '../auth/token';
import { ApiError, apiRequest, NetworkError, type ApiRequest } from './http';
import type {
  CatalogCategory,
  Happening,
  HappeningDraft,
  HappeningVersionSummary,
  MyMeeting,
  NearbyHappening,
  Nickname,
  OwnProfile,
  Participant,
  MeetingRequest,
  Reputation,
  Session,
} from './types';

/** A failed request as components see it. */
export interface ApiFailure {
  readonly kind: 'network' | 'auth' | 'api';
  readonly status?: number;
  readonly code?: string;
  readonly message: string;
}

/** Turns any thrown error of the HTTP layer into an ApiFailure. */
export function toFailure(error: unknown): ApiFailure {
  if (error instanceof NetworkError) return { kind: 'network', message: error.message };
  if (error instanceof AuthRequiredError) return { kind: 'auth', status: 401, message: error.message };
  if (error instanceof ApiError) return { kind: 'api', status: error.status, code: error.code, message: error.message };
  return { kind: 'api', message: error instanceof Error ? error.message : String(error) };
}

const baseQuery: BaseQueryFn<ApiRequest, unknown, ApiFailure> = async (request) => {
  try {
    return { data: await apiRequest(request) };
  } catch (error: unknown) {
    return { error: toFailure(error) };
  }
};

/** A nearby search: the user's point, the radius they chose and the categories they picked (none = all). */
export interface NearbyQuery {
  readonly longitude: number;
  readonly latitude: number;
  readonly radiusMeters: number;
  readonly categoryIds: readonly string[];
}

function nearbyUrl({ longitude, latitude, radiusMeters, categoryIds }: NearbyQuery): string {
  const params = new URLSearchParams({ lon: longitude.toFixed(5), lat: latitude.toFixed(5), radius: String(radiusMeters) });
  for (const categoryId of categoryIds) params.append('categoryIds', categoryId);
  return `/web/discovery/happenings?${params}`;
}

/**
 * Reads from the backend. Writes go through the outbox (src/outbox), which invalidates these tags. The cache is
 * persisted (IndexedDB), so the last answers stay visible offline.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Happening', 'MyHappenings', 'MyMeetings', 'Participants', 'Requests', 'Draft', 'Versions', 'Nearby', 'Profile'],
  // Restores the persisted cache after a reload (redux-persist).
  extractRehydrationInfo(action, { reducerPath }): any {
    if (action.type === REHYDRATE && typeof action === 'object' && 'payload' in action) {
      const payload = (action as { payload?: Record<string, unknown> }).payload;
      return payload?.[reducerPath];
    }
    return undefined;
  },
  refetchOnReconnect: true,
  // The restored cache looks fresh to RTK Query; ask again when a screen opens (the cached answer shows meanwhile and offline).
  refetchOnMountOrArgChange: true,
  endpoints: (build) => ({
    startSession: build.mutation<Session, void>({ query: () => ({ url: '/web/identity/session', method: 'POST' }) }),
    resendVerification: build.mutation<void, void>({ query: () => ({ url: '/web/identity/email-verification', method: 'POST' }) }),
    ownProfile: build.query<OwnProfile, void>({ query: () => ({ url: '/web/profiles/me' }), providesTags: ['Profile'] }),
    ownReputation: build.query<Reputation, void>({ query: () => ({ url: '/web/reputation/me' }), providesTags: ['Profile'] }),
    nearby: build.query<NearbyHappening[], NearbyQuery>({ query: (query) => ({ url: nearbyUrl(query) }), providesTags: ['Nearby'] }),
    happening: build.query<Happening, string>({ query: (id) => ({ url: `/web/happenings/${id}` }), providesTags: (_r, _e, id) => [{ type: 'Happening', id }] }),
    draft: build.query<HappeningDraft, string>({ query: (id) => ({ url: `/web/happenings/${id}/draft` }), providesTags: (_r, _e, id) => [{ type: 'Draft', id }] }),
    versions: build.query<HappeningVersionSummary[], string>({
      query: (id) => ({ url: `/web/happenings/${id}/versions` }),
      providesTags: (_r, _e, id) => [{ type: 'Versions', id }],
    }),
    myHappenings: build.query<Happening[], void>({ query: () => ({ url: '/web/happenings/mine' }), providesTags: ['MyHappenings'] }),
    myMeetings: build.query<MyMeeting[], void>({ query: () => ({ url: '/web/meetings/mine' }), providesTags: ['MyMeetings'] }),
    participants: build.query<Participant[], string>({
      query: (id) => ({ url: `/web/happenings/${id}/participants` }),
      providesTags: (_r, _e, id) => [{ type: 'Participants', id }],
    }),
    requests: build.query<MeetingRequest[], string>({
      query: (id) => ({ url: `/web/happenings/${id}/meetings` }),
      providesTags: (_r, _e, id) => [{ type: 'Requests', id }],
    }),
    catalog: build.query<{ categories: CatalogCategory[] }, string>({ query: (country) => ({ url: `/web/activity-catalog?country=${encodeURIComponent(country)}` }) }),
    nicknames: build.query<Nickname[], readonly string[]>({
      query: (accountIds) => ({ url: `/web/profiles/nicknames?${new URLSearchParams(accountIds.map((id) => ['accountIds', id]))}` }),
    }),
  }),
});
