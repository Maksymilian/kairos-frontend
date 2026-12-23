import type { HappeningChange, HappeningContent } from '../api/types';
import { fromLocalInput, toLocalInput } from '../lib/datetime';
import type { LngLat } from '../lib/geo';

/** Limits the backend enforces (Happening Coordination); checked here too so mistakes show before sending. */
export const TITLE_MAX_LENGTH = 120;
export const MIN_CAPACITY = 2;
export const MAX_CAPACITY = 100;

/** The form's values, as the inputs hold them. */
export interface FormValues {
  title: string;
  description: string;
  categoryId: string;
  activityTypeId: string;
  location: LngLat | undefined;
  startsAt: string;
  endsAt: string;
  joiningDeadline: string;
  capacity: string;
  requiresApproval: boolean;
}

/** A form field. */
export type Field = keyof FormValues;

/** Error message keys per field. */
export type Errors = Partial<Record<Field, string>>;

const REQUIRED: readonly Field[] = ['title', 'categoryId', 'activityTypeId', 'location', 'startsAt', 'endsAt', 'joiningDeadline', 'capacity'];

/** Checks the values like the backend does: time order and capacity always, required fields only for publishing. */
export function validate(values: FormValues, publishing: boolean): Errors {
  const errors: Errors = {};
  if (publishing) for (const field of REQUIRED) if (values[field] === '' || values[field] === undefined) errors[field] = 'form.required';
  if (values.title.trim().length > TITLE_MAX_LENGTH) errors.title = 'form.titleTooLong';
  if (values.capacity !== '') {
    const capacity = Number(values.capacity);
    if (!Number.isInteger(capacity) || capacity < MIN_CAPACITY || capacity > MAX_CAPACITY) errors.capacity = 'form.capacityRange';
  }
  const starts = fromLocalInput(values.startsAt);
  const ends = fromLocalInput(values.endsAt);
  const deadline = fromLocalInput(values.joiningDeadline);
  if (starts && ends && Date.parse(ends) <= Date.parse(starts)) errors.endsAt = 'form.endAfterStart';
  if (starts && deadline && Date.parse(deadline) > Date.parse(starts)) errors.joiningDeadline = 'form.deadlineBeforeStart';
  if (publishing && starts && Date.parse(starts) <= Date.now()) errors.startsAt = 'form.inFuture';
  return errors;
}

/** Turns stored content into form values. */
export function valuesOf(content: HappeningContent | undefined): FormValues {
  return {
    title: content?.title ?? '',
    description: content?.description ?? '',
    categoryId: content?.categoryId ?? '',
    activityTypeId: content?.activityTypeId ?? '',
    location: content?.location ? { longitude: content.location.longitude, latitude: content.location.latitude } : undefined,
    startsAt: toLocalInput(content?.startsAt),
    endsAt: toLocalInput(content?.endsAt),
    joiningDeadline: toLocalInput(content?.joiningDeadline),
    capacity: content?.capacity ? String(content.capacity.maximum) : '',
    requiresApproval: content?.requiresApproval ?? false,
  };
}

/** Values of a new happening: starts in three hours, two hours long, joining closes 30 minutes before. */
export function defaultValues(): FormValues {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 3);
  const end = new Date(start.getTime() + 2 * 3_600_000);
  const deadline = new Date(start.getTime() - 30 * 60_000);
  return {
    ...valuesOf(undefined),
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
    joiningDeadline: toLocalInput(deadline.toISOString()),
    capacity: '4',
  };
}

/** Turns form values into the change to send; with `base`, only fields that differ from it. */
export function changeOf(values: FormValues, base?: FormValues): HappeningChange {
  const change: Record<string, unknown> = {};
  const set = (field: Field, value: unknown) => {
    if (!base || JSON.stringify(values[field]) !== JSON.stringify(base[field])) change[field] = value;
  };
  if (values.title.trim()) set('title', values.title.trim());
  if (values.description.trim() || (base && base.description)) set('description', values.description.trim());
  if (values.categoryId) set('categoryId', values.categoryId);
  if (values.activityTypeId) set('activityTypeId', values.activityTypeId);
  if (values.location) set('location', { longitude: values.location.longitude, latitude: values.location.latitude });
  if (values.startsAt) set('startsAt', fromLocalInput(values.startsAt));
  if (values.endsAt) set('endsAt', fromLocalInput(values.endsAt));
  if (values.joiningDeadline) set('joiningDeadline', fromLocalInput(values.joiningDeadline));
  if (values.capacity) set('capacity', { maximum: Number(values.capacity) });
  set('requiresApproval', values.requiresApproval);
  return change as HappeningChange;
}
