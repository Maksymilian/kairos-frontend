/** Formats a UTC instant as a local date and time in the interface language, e.g. "pt., 23 gru, 18:00". */
export function formatDateTime(isoInstant: string, language: string): string {
  return new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(isoInstant));
}

/** Formats only the local time of a UTC instant, e.g. "20:00". */
export function formatTime(isoInstant: string, language: string): string {
  return new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(new Date(isoInstant));
}

/** Turns a UTC instant into the value of an `<input type="datetime-local">` in the user's time zone. */
export function toLocalInput(isoInstant: string | undefined): string {
  if (!isoInstant) return '';
  const date = new Date(isoInstant);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Turns a `datetime-local` value (local wall time) into a UTC ISO instant, as the backend stores dates. */
export function fromLocalInput(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
