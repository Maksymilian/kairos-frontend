/** Smallest search radius a user may choose, in metres (the backend refuses less). */
export const MIN_RADIUS_METERS = 500;
/** Largest search radius, in metres (PDF §3: discovery reaches at most 10 km). */
export const MAX_RADIUS_METERS = 10_000;
/** The slider moves in 100 m steps. */
export const RADIUS_STEP_METERS = 100;
/** The radius used until the user picks one. */
export const DEFAULT_RADIUS_METERS = 5_000;

/** Returns `meters` as a radius the backend accepts: a whole step between the limits. */
export function clampRadius(meters: number): number {
  if (!Number.isFinite(meters)) return DEFAULT_RADIUS_METERS;
  const stepped = Math.round(meters / RADIUS_STEP_METERS) * RADIUS_STEP_METERS;
  return Math.min(MAX_RADIUS_METERS, Math.max(MIN_RADIUS_METERS, stepped));
}

/** Formats a distance for people: "800 m" below 1 km, otherwise "1.3 km" (with the language's decimal mark). */
export function formatDistance(meters: number, language: string): string {
  if (meters < 1000) return `${new Intl.NumberFormat(language, { maximumFractionDigits: 0 }).format(meters)} m`;
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(meters / 1000)} km`;
}
