import { readFileSync } from 'node:fs';
import type { BrowserContext, Route } from '@playwright/test';

// An in-memory stand-in for kairos-backend's /web routes, shared by every browser context of a test, so user A and
// user B see the same happenings. Callers are identified by the e2e login's token `e2e-<account>`.

const AVATAR = readFileSync(new URL('./fixtures/avatar.webp', import.meta.url));

const CATALOG = [
  { categoryId: 'SPORT', activityTypeIds: ['PADEL', 'TENNIS', 'RUNNING'] },
  { categoryId: 'MUSIC', activityTypeIds: ['JAM_SESSION', 'KARAOKE'] },
  { categoryId: 'SOCIAL', activityTypeIds: ['COFFEE', 'WALK'] },
];

const NICKNAMES: Record<string, { nicknameKey: string; nickname: string }> = {
  anna: { nicknameKey: 'n0003', nickname: 'WesołyPingwin' },
  ben: { nicknameKey: 'n0008', nickname: 'TańczącyChomik' },
};

interface Point {
  longitude: number;
  latitude: number;
}

interface Content {
  title?: string;
  description?: string;
  categoryId?: string;
  activityTypeId?: string;
  location?: Point;
  startsAt?: string;
  endsAt?: string;
  joiningDeadline?: string;
  capacity?: { maximum: number };
  requiresApproval: boolean;
}

interface StoredHappening {
  id: string;
  organizerId: string;
  status: 'CREATED' | 'OPEN' | 'FULLY_BOOKED' | 'CANCELLED' | 'COMPLETED';
  content: Content;
  draft: Content | undefined;
  versions: Array<{ version: number; publishedAt: string; publishedBy: string }>;
  occupied: number;
  creationKey?: string;
}

interface StoredMeeting {
  id: string;
  happeningId: string;
  userAccountId: string;
  status: 'REQUESTED' | 'ACCEPTED' | 'JOINED' | 'WITHDRAWN' | 'REJECTED';
  requestedAt: string;
  joinedAt?: string;
  rejectionReason?: string;
}

/** The fake backend's data; tests may change it directly (e.g. fill a happening). */
export class MockBackend {
  readonly happenings = new Map<string, StoredHappening>();
  readonly meetings: StoredMeeting[] = [];
  /** Each account's ranked preferred languages (`PATCH /profiles/me`). */
  readonly preferredLanguages = new Map<string, string[]>();
  private nextId = 1;

  /** Serves this backend to a browser context (all its pages). */
  async attach(context: BrowserContext): Promise<void> {
    await context.route('**/web/**', (route) => this.handle(route));
    await context.route('https://tiles.openfreemap.org/**', (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ version: 8, sources: {}, layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#EEF4F1' } }] }),
      }),
    );
  }

  /** Adds a published happening, as if another organizer had created it. */
  seedHappening(organizer: string, content: Partial<Content> & { location: Point }): string {
    const id = this.id('g');
    const startsAt = Date.now() + 24 * 3_600_000;
    this.happenings.set(id, {
      id,
      organizerId: organizer,
      status: 'OPEN',
      content: {
        title: 'Padel',
        categoryId: 'SPORT',
        activityTypeId: 'PADEL',
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(startsAt + 2 * 3_600_000).toISOString(),
        joiningDeadline: new Date(startsAt - 1_800_000).toISOString(),
        capacity: { maximum: 4 },
        requiresApproval: false,
        ...content,
      },
      draft: undefined,
      versions: [{ version: 1, publishedAt: new Date().toISOString(), publishedBy: organizer }],
      occupied: 1,
    });
    return id;
  }

  private id(prefix: string): string {
    return `${prefix}${String(this.nextId++).padStart(4, '0')}-0000-4000-8000-000000000000`;
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const caller = (request.headers().authorization ?? '').replace(/^Bearer e2e-/, '');
    if (!caller || caller.startsWith('Bearer')) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    const body = request.postDataJSON() as Record<string, unknown> | null;
    const result = this.answer(request.method(), url, caller, body ?? {}, request.headers()['idempotency-key']);
    if (result.status === 200 && result.binary) return route.fulfill({ status: 200, contentType: 'image/webp', body: result.binary });
    return route.fulfill({ status: result.status, json: result.json });
  }

  private answer(
    method: string,
    url: URL,
    caller: string,
    body: Record<string, unknown>,
    idempotencyKey: string | undefined,
  ): { status: number; json?: unknown; binary?: Buffer } {
    const path = url.pathname.replace(/^\/web/, '');
    const ok = (json?: unknown, status = 200) => ({ status, json });
    const fail = (status: number, error?: string) => ({ status, json: { statusCode: status, error, message: error ?? 'Error' } });
    let match: RegExpMatchArray | null;

    if (method === 'POST' && path === '/identity/session') return ok({ userAccountId: caller, emailStatus: 'VERIFIED' });
    const profile = () => ({ id: `p-${caller}`, visibility: 'PUBLIC', preferredLanguages: this.preferredLanguages.get(caller) ?? [], ...NICKNAMES[caller] });
    if (method === 'GET' && path === '/profiles/me') return ok(profile());
    if (method === 'PATCH' && path === '/profiles/me') {
      if (Array.isArray(body.preferredLanguages)) this.preferredLanguages.set(caller, body.preferredLanguages.map(String));
      return ok(profile());
    }
    if (method === 'GET' && path === '/reputation/me') return ok({ points: 50, max: 100 });
    if (method === 'GET' && path === '/activity-catalog') return ok({ categories: url.searchParams.get('country') === 'PL' ? CATALOG : [] });
    if (method === 'GET' && path === '/profiles/nicknames') {
      return ok(url.searchParams.getAll('accountIds').flatMap((id) => (NICKNAMES[id] ? [{ accountId: id, ...NICKNAMES[id] }] : [])));
    }
    if (method === 'GET' && (match = path.match(/^\/avatars\/(n\d{4})$/))) return { status: 200, binary: AVATAR };
    if (method === 'GET' && path === '/discovery/happenings') return ok(this.nearby(url));
    if (method === 'GET' && path === '/happenings/mine') {
      return ok([...this.happenings.values()].filter((g) => g.organizerId === caller).map((g) => this.view(g, caller)));
    }
    if (method === 'GET' && path === '/meetings/mine') {
      return ok(
        this.meetings
          .filter((p) => p.userAccountId === caller)
          .map((p) => ({ ...p, happening: this.view(this.happenings.get(p.happeningId)!, caller) })),
      );
    }
    if (method === 'POST' && path === '/happenings') {
      const existing = [...this.happenings.values()].find((g) => g.organizerId === caller && idempotencyKey && g.creationKey === idempotencyKey);
      if (existing) return ok(this.view(existing, caller));
      const id = this.id('g');
      const happening: StoredHappening = {
        id,
        organizerId: caller,
        status: 'CREATED',
        content: { requiresApproval: false, ...(body as Partial<Content>) },
        draft: undefined,
        versions: [],
        occupied: 1,
        creationKey: idempotencyKey,
      };
      this.happenings.set(id, happening);
      return ok(this.view(happening, caller), 201);
    }
    if ((match = path.match(/^\/happenings\/([^/]+)(\/.*)?$/))) {
      const happening = this.happenings.get(match[1] ?? '');
      const rest = match[2] ?? '';
      if (!happening || (happening.status === 'CREATED' && happening.organizerId !== caller)) return fail(404);
      const organizer = happening.organizerId === caller;
      const own = this.meetings.find((p) => p.happeningId === happening.id && p.userAccountId === caller);

      if (method === 'GET' && rest === '') return ok(this.view(happening, caller));
      if (method === 'GET' && rest === '/draft') return organizer ? ok(this.draftView(happening)) : fail(404);
      if (method === 'GET' && rest === '/versions') return organizer ? ok(happening.versions) : fail(404);
      if (method === 'PATCH' && rest === '') {
        if (!organizer) return fail(403, 'NOT_ORGANIZER');
        if (happening.status === 'CREATED') happening.content = { ...happening.content, ...(body as Partial<Content>) };
        else happening.draft = { ...(happening.draft ?? happening.content), ...(body as Partial<Content>) };
        return ok(this.draftView(happening));
      }
      if (method === 'POST' && rest === '/publish') {
        if (!organizer) return fail(403, 'NOT_ORGANIZER');
        if (happening.status !== 'CREATED' && !happening.draft) return fail(409, 'NOTHING_TO_PUBLISH');
        if (happening.draft) happening.content = happening.draft;
        happening.draft = undefined;
        if (happening.status === 'CREATED') happening.status = 'OPEN';
        happening.versions.push({ version: happening.versions.length + 1, publishedAt: new Date().toISOString(), publishedBy: caller });
        return ok(this.view(happening, caller));
      }
      if (method === 'POST' && (rest === '/cancel' || rest === '/complete')) {
        if (!organizer) return fail(403, 'NOT_ORGANIZER');
        happening.status = rest === '/cancel' ? 'CANCELLED' : 'COMPLETED';
        return ok(this.view(happening, caller));
      }
      if (method === 'POST' && rest === '/meetings') {
        if (organizer) return fail(409, 'INVALID_STATUS');
        if (happening.status === 'FULLY_BOOKED') return fail(409, 'HAPPENING_FULL');
        if (happening.status !== 'OPEN') return fail(409, 'HAPPENING_CLOSED');
        if (own && ['REQUESTED', 'ACCEPTED', 'JOINED'].includes(own.status)) return fail(409, 'ALREADY_PARTICIPATING');
        const meeting: StoredMeeting = own ?? {
          id: this.id('p'),
          happeningId: happening.id,
          userAccountId: caller,
          status: 'REQUESTED',
          requestedAt: new Date().toISOString(),
        };
        meeting.status = 'REQUESTED';
        if (!own) this.meetings.push(meeting);
        if (!happening.content.requiresApproval) this.take(happening, meeting);
        return ok(meeting, 201);
      }
      if (method === 'GET' && rest === '/meetings') {
        return organizer ? ok(this.meetings.filter((p) => p.happeningId === happening.id)) : fail(403, 'NOT_ORGANIZER');
      }
      if (method === 'POST' && (match = rest.match(/^\/meetings\/([^/]+)\/accept$/))) {
        if (!organizer) return fail(403, 'NOT_ORGANIZER');
        const meeting = this.meetings.find((p) => p.id === match?.[1] && p.happeningId === happening.id);
        if (!meeting) return fail(404);
        if (meeting.status !== 'REQUESTED') return fail(409, 'INVALID_STATUS');
        this.take(happening, meeting);
        return ok(meeting);
      }
      if (method === 'DELETE' && rest === '/meetings/me') {
        if (!own) return fail(404);
        if (own.status === 'JOINED') happening.occupied -= 1;
        if (happening.status === 'FULLY_BOOKED') happening.status = 'OPEN';
        own.status = 'WITHDRAWN';
        return ok(own);
      }
      if (method === 'GET' && rest === '/participants') {
        if (!organizer && own?.status !== 'JOINED') return fail(403, 'NOT_A_PARTICIPANT');
        return ok([
          { userAccountId: happening.organizerId, role: 'ORGANIZER' },
          ...this.meetings
            .filter((p) => p.happeningId === happening.id && p.status === 'JOINED')
            .map((p) => ({ userAccountId: p.userAccountId, role: 'PARTICIPANT', joinedAt: p.joinedAt })),
        ]);
      }
    }
    return fail(404);
  }

  private take(happening: StoredHappening, meeting: StoredMeeting): void {
    const maximum = happening.content.capacity?.maximum ?? 2;
    if (happening.occupied >= maximum) {
      meeting.status = 'REJECTED';
      meeting.rejectionReason = 'HAPPENING_FULL';
      return;
    }
    meeting.status = 'JOINED';
    meeting.joinedAt = new Date().toISOString();
    happening.occupied += 1;
    if (happening.occupied >= maximum) happening.status = 'FULLY_BOOKED';
  }

  private nearby(url: URL) {
    const lon = Number(url.searchParams.get('lon'));
    const lat = Number(url.searchParams.get('lat'));
    const radius = Number(url.searchParams.get('radius') ?? 5000);
    const categories = url.searchParams.getAll('categoryIds');
    return [...this.happenings.values()]
      .filter((g) => g.status === 'OPEN' && g.content.location && (categories.length === 0 || categories.includes(g.content.categoryId ?? '')))
      .map((g) => ({ g, distance: distance({ longitude: lon, latitude: lat }, g.content.location!) }))
      .filter(({ distance: d }) => d <= radius)
      .sort((a, b) => a.distance - b.distance)
      .map(({ g, distance: d }) => ({
        happeningId: g.id,
        organizerAccountId: g.organizerId,
        title: g.content.title,
        categoryId: g.content.categoryId,
        activityTypeId: g.content.activityTypeId,
        approximateLocation: approximate(g.content.location!),
        startsAt: g.content.startsAt,
        joiningDeadline: g.content.joiningDeadline,
        availableSlots: (g.content.capacity?.maximum ?? 0) - g.occupied,
        replacementRequired: false,
        distanceMeters: Math.round(d / 100) * 100,
      }));
  }

  private view(happening: StoredHappening, caller: string) {
    const organizer = happening.organizerId === caller;
    const joined = this.meetings.some((p) => p.happeningId === happening.id && p.userAccountId === caller && p.status === 'JOINED');
    const { location, ...content } = happening.content;
    const exact = organizer || joined;
    return {
      ...content,
      ...(location ? { location: { ...(exact ? location : approximate(location)), precision: exact ? 'EXACT' : 'APPROXIMATE' } } : {}),
      id: happening.id,
      organizerAccountId: happening.organizerId,
      status: happening.status,
      publishedVersion: happening.versions.length,
      organizer,
      occupied: happening.occupied,
      availableSlots: happening.content.capacity ? happening.content.capacity.maximum - happening.occupied : undefined,
      hasDraftEdits: organizer ? happening.draft !== undefined : undefined,
    };
  }

  private draftView(happening: StoredHappening) {
    const content = happening.draft ?? happening.content;
    return {
      happeningId: happening.id,
      publishedVersion: happening.versions.length,
      pendingEdits: happening.draft ? 1 : 0,
      content: { ...content, ...(content.location ? { location: { ...content.location, precision: 'EXACT' } } : {}) },
    };
  }
}

function distance(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

function approximate(point: Point): Point {
  const cell = 0.003;
  return { longitude: Math.round(point.longitude / cell) * cell, latitude: Math.round(point.latitude / cell) * cell };
}
