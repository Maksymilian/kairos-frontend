/** Returns a random UUID: idempotency keys of queued creates and local ids of not yet sent happenings. */
export function newId(): string {
  return crypto.randomUUID();
}
