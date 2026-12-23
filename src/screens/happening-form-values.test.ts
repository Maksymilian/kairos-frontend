import { describe, expect, it } from 'vitest';
import { changeOf, validate, valuesOf, type FormValues } from './happening-form-values';

const future = (hours: number) => {
  const date = new Date(Date.now() + hours * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const complete: FormValues = {
  title: 'Padel',
  description: '',
  categoryId: 'SPORT',
  activityTypeId: 'PADEL',
  location: { longitude: 21, latitude: 52 },
  startsAt: future(24),
  endsAt: future(26),
  joiningDeadline: future(23),
  capacity: '4',
  requiresApproval: false,
};

describe('validate', () => {
  it('accepts a complete happening for publishing', () => {
    expect(validate(complete, true)).toEqual({});
  });

  it('requires every field only for publishing', () => {
    const empty = { ...complete, title: '', location: undefined, capacity: '' };
    expect(Object.keys(validate(empty, false))).toEqual([]);
    expect(Object.keys(validate(empty, true)).sort()).toEqual(['capacity', 'location', 'title']);
  });

  it('checks capacity, time order and the title length', () => {
    expect(validate({ ...complete, capacity: '1' }, false)).toEqual({ capacity: 'form.capacityRange' });
    expect(validate({ ...complete, capacity: '101' }, false)).toEqual({ capacity: 'form.capacityRange' });
    expect(validate({ ...complete, endsAt: complete.startsAt }, false)).toEqual({ endsAt: 'form.endAfterStart' });
    expect(validate({ ...complete, joiningDeadline: future(25) }, false)).toEqual({ joiningDeadline: 'form.deadlineBeforeStart' });
    expect(validate({ ...complete, title: 'x'.repeat(121) }, false)).toEqual({ title: 'form.titleTooLong' });
  });
});

describe('changeOf', () => {
  it('sends UTC instants and the exact place', () => {
    const change = changeOf(complete);
    expect(change).toMatchObject({ title: 'Padel', capacity: { maximum: 4 }, location: { longitude: 21, latitude: 52 }, requiresApproval: false });
    expect(change.startsAt).toMatch(/Z$/);
  });

  it('sends only what changed when editing', () => {
    const base = valuesOf({ ...changeOf(complete), location: { longitude: 21, latitude: 52, precision: 'EXACT' }, requiresApproval: false });
    expect(changeOf({ ...base, title: 'Squash' }, base)).toEqual({ title: 'Squash' });
  });
});
