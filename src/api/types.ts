// Shapes of the backend's responses (kairos-backend, /web/... routes). Codes stay codes; texts come from i18n.

/** Statuses of a happening's lifecycle. */
export type HappeningStatus = 'CREATED' | 'OPEN' | 'FULLY_BOOKED' | 'CANCELLED' | 'EXPIRED' | 'COMPLETED';

/** Statuses of a meeting. */
export type MeetingStatus = 'REQUESTED' | 'ACCEPTED' | 'JOINED' | 'WITHDRAWN' | 'REJECTED';

/** E-mail states of an account; only VERIFIED may use the app beyond the own profile. */
export type EmailStatus = 'NOT_PROVIDED' | 'PROVIDED' | 'VERIFIED' | 'REJECTED';

/** A place as the caller may see it: exact for the organizer and joined participants, else a ~300 m cell centre. */
export interface LocationView {
  readonly longitude: number;
  readonly latitude: number;
  readonly precision: 'EXACT' | 'APPROXIMATE';
}

/** What the organizer describes. Fields are missing while a never-published happening is incomplete. */
export interface HappeningContent {
  readonly title?: string;
  readonly description?: string;
  readonly categoryId?: string;
  readonly activityTypeId?: string;
  readonly location?: LocationView;
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly joiningDeadline?: string;
  readonly capacity?: { readonly maximum: number };
  readonly requiresApproval: boolean;
}

/** A happening as the caller may see it. */
export interface Happening extends HappeningContent {
  readonly id: string;
  readonly organizerAccountId: string;
  readonly status: HappeningStatus;
  readonly publishedVersion: number;
  readonly organizer: boolean;
  readonly occupied: number;
  readonly availableSlots?: number;
  readonly hasDraftEdits?: boolean;
}

/** The organizer's unpublished draft. */
export interface HappeningDraft {
  readonly happeningId: string;
  readonly publishedVersion: number;
  readonly pendingEdits: number;
  readonly content: HappeningContent;
}

/** One line of the version list. */
export interface HappeningVersionSummary {
  readonly version: number;
  readonly publishedAt: string;
  readonly publishedBy: string;
  readonly rollbackOf?: number;
}

/** One discovery result. */
export interface NearbyHappening {
  readonly happeningId: string;
  readonly organizerAccountId: string;
  readonly title: string;
  readonly categoryId: string;
  readonly activityTypeId: string;
  readonly approximateLocation: { readonly longitude: number; readonly latitude: number };
  readonly startsAt: string;
  readonly joiningDeadline: string;
  readonly availableSlots: number;
  readonly replacementRequired: boolean;
  readonly distanceMeters: number;
}

/** The caller's meeting. */
export interface Meeting {
  readonly id: string;
  readonly happeningId: string;
  readonly status: MeetingStatus;
  readonly rejectionReason?: 'HAPPENING_FULL' | 'JOINING_DEADLINE_PASSED' | 'HAPPENING_CLOSED';
  readonly requestedAt: string;
  readonly joinedAt?: string;
  readonly withdrawnAt?: string;
  readonly rejectedAt?: string;
}

/** A meeting in the organizer's request list. */
export interface MeetingRequest extends Meeting {
  readonly userAccountId: string;
}

/** The caller's meeting with its happening. */
export interface MyMeeting extends Meeting {
  readonly happening: Happening;
}

/** Someone holding a slot. */
export interface Participant {
  readonly userAccountId: string;
  readonly role: 'ORGANIZER' | 'PARTICIPANT';
  readonly joinedAt?: string;
}

/** A public pseudonym. */
export interface Nickname {
  readonly accountId: string;
  readonly nicknameKey: string;
  readonly nickname: string;
}

/** The caller's own profile (the fields this app uses). */
export interface OwnProfile {
  readonly id: string;
  readonly nickname: string;
  readonly nicknameKey: string;
  readonly visibility: 'PUBLIC' | 'HIDDEN';
  /** Languages the user speaks, ranked (language tags such as `pl`); the first Polish or English one is the interface language. */
  readonly preferredLanguages: readonly string[];
}

/** The caller's reputation. */
export interface Reputation {
  readonly points: number;
  readonly max: number;
}

/** The answer to a login. */
export interface Session {
  readonly userAccountId: string;
  readonly emailStatus: EmailStatus;
}

/** One catalog category: codes only. */
export interface CatalogCategory {
  readonly categoryId: string;
  readonly activityTypeIds: readonly string[];
}

/** What the organizer sends when creating or editing (exact location as plain coordinates). */
export interface HappeningChange {
  readonly title?: string;
  readonly description?: string;
  readonly categoryId?: string;
  readonly activityTypeId?: string;
  readonly location?: { readonly longitude: number; readonly latitude: number };
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly joiningDeadline?: string;
  readonly capacity?: { readonly maximum: number };
  readonly requiresApproval?: boolean;
}
