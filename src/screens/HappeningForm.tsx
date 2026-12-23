import { ChevronLeft, LocateFixed } from 'lucide-react';
import { lazy, Suspense, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/api';
import type { Happening } from '../api/types';
import { MapBoundary } from '../components/MapBoundary';
import { PageHero } from '../components/PageHero';
import ui from '../components/ui.module.css';
import { useCatalog } from '../hooks/useCatalog';
import { usePosition } from '../hooks/usePosition';
import { useCatalogText } from '../i18n/catalog-text';
import { countryAt } from '../lib/country';
import { cx } from '../lib/cx';
import { newId } from '../lib/ids';
import { submitWrite } from '../outbox/engine';
import { LOCAL_ID_PREFIX } from '../outbox/outbox';
import { countryFound } from '../store/prefs';
import { useAppDispatch } from '../store/store';
import styles from './HappeningForm.module.css';
import { changeOf, defaultValues, MAX_CAPACITY, MIN_CAPACITY, TITLE_MAX_LENGTH, validate, valuesOf, type Errors, type Field, type FormValues } from './happening-form-values';

const PlacePicker = lazy(async () => ({ default: (await import('../components/maps')).PlacePicker }));

function FieldError({ id, error }: { id: string; error: string | undefined }) {
  const { t } = useTranslation();
  return error ? (
    <span id={id} className={ui.error}>
      {t(error)}
    </span>
  ) : null;
}

function Form({ initial, happening }: { initial: FormValues; happening?: Happening }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const text = useCatalogText();
  const catalog = useCatalog();
  const { state: position, locate } = usePosition();
  const ids = useId();
  const [chosen, setValues] = useState(initial);
  // Without a map (keyboard, screen reader) the user's position is the way to set the place; the pin can still move.
  const values = useMemo(
    () => (chosen.location || position.status !== 'located' ? chosen : { ...chosen, location: position.position }),
    [chosen, position],
  );
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<string>();
  const [busy, setBusy] = useState(false);
  const editing = happening !== undefined;
  const published = happening !== undefined && happening.status !== 'CREATED';

  useEffect(() => {
    if (values.location) dispatch(countryFound(countryAt(values.location.longitude, values.location.latitude)));
  }, [values.location, dispatch]);

  useEffect(() => {
    if (position.status === 'located') dispatch(countryFound(countryAt(position.position.longitude, position.position.latitude)));
  }, [position, dispatch]);

  const categories = useMemo(
    () => [...catalog.categories].sort((a, b) => text.category(a.categoryId).localeCompare(text.category(b.categoryId), i18n.language)),
    [catalog.categories, text, i18n.language],
  );
  const activityTypes = useMemo(() => {
    const category = catalog.categories.find((c) => c.categoryId === values.categoryId);
    return [...(category?.activityTypeIds ?? [])].sort((a, b) => text.activityType(a).localeCompare(text.activityType(b), i18n.language));
  }, [catalog.categories, values.categoryId, text, i18n.language]);

  function update<K extends Field>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value, ...(field === 'categoryId' ? { activityTypeId: '' } : {}) }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function save(publish: boolean) {
    const found = validate(values, publish);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setSummary(t('form.fixErrors'));
      document.getElementById(`${ids}-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSummary(undefined);
    setBusy(true);
    const label = values.title.trim();
    let target: string;
    if (happening) {
      target = happening.id;
      const change = changeOf(values, initial);
      if (Object.keys(change).length > 0) {
        const outcome = await dispatch(submitWrite({ kind: 'edit', happeningId: happening.id, change }, label));
        if (outcome.status === 'failed') return fail(outcome.failure.code, outcome.details);
      }
    } else {
      const localId = newId();
      const outcome = await dispatch(submitWrite({ kind: 'create', localId, idempotencyKey: newId(), change: changeOf(values) }, label));
      if (outcome.status === 'failed') return fail(outcome.failure.code, outcome.details);
      target = outcome.status === 'sent' ? (outcome.data as Happening).id : `${LOCAL_ID_PREFIX}${localId}`;
    }
    if (publish) {
      const outcome = await dispatch(submitWrite({ kind: 'publish', happeningId: target }, label));
      if (outcome.status === 'failed' && !target.startsWith(LOCAL_ID_PREFIX)) {
        setBusy(false);
        navigate(`/organize/${target}`, { replace: true });
        return;
      }
    }
    setBusy(false);
    navigate(target.startsWith(LOCAL_ID_PREFIX) ? '/organize' : `/organize/${target}`, { replace: true });
  }

  function fail(code: string | undefined, details: readonly string[]) {
    setBusy(false);
    const fieldErrors: Errors = {};
    for (const detail of details) if (detail in values) fieldErrors[detail as Field] = `errors.${code ?? 'INVALID_CONTENT'}`;
    setErrors(fieldErrors);
    setSummary(t(`errors.${code ?? 'UNKNOWN'}`, { defaultValue: t('errors.UNKNOWN') }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void save(submitter?.value === 'publish');
  }

  const field = (name: Field) => ({
    id: `${ids}-${name}`,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${ids}-${name}-error` : undefined,
  });

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {published && <p className={cx(ui.card, styles.note)}>{t('form.publishedNote')}</p>}

      <div className={ui.field}>
        <label htmlFor={`${ids}-title`} className={ui.label}>
          {t('form.title')}
        </label>
        <input {...field('title')} className={ui.input} value={values.title} maxLength={TITLE_MAX_LENGTH + 20} onChange={(e) => update('title', e.target.value)} />
        <FieldError id={`${ids}-title-error`} error={errors.title} />
      </div>

      <div className={styles.twoColumns}>
        <div className={ui.field}>
          <label htmlFor={`${ids}-categoryId`} className={ui.label}>
            {t('form.category')}
          </label>
          <select
            {...field('categoryId')}
            className={ui.input}
            value={values.categoryId}
            disabled={catalog.status !== 'ready'}
            onChange={(e) => update('categoryId', e.target.value)}
          >
            <option value="">{t('form.choose')}</option>
            {categories.map(({ categoryId }) => (
              <option key={categoryId} value={categoryId}>
                {text.category(categoryId)}
              </option>
            ))}
            {values.categoryId && !categories.some((c) => c.categoryId === values.categoryId) && (
              <option value={values.categoryId}>{text.category(values.categoryId)}</option>
            )}
          </select>
          <FieldError id={`${ids}-categoryId-error`} error={errors.categoryId} />
          {catalog.status === 'no-country' && <span className={ui.hint}>{t('form.catalogNeedsPlace')}</span>}
          {catalog.status === 'ready' && catalog.categories.length === 0 && <span className={ui.hint}>{t('catalog.notAvailable')}</span>}
        </div>
        <div className={ui.field}>
          <label htmlFor={`${ids}-activityTypeId`} className={ui.label}>
            {t('form.activityType')}
          </label>
          <select
            {...field('activityTypeId')}
            className={ui.input}
            value={values.activityTypeId}
            disabled={!values.categoryId}
            onChange={(e) => update('activityTypeId', e.target.value)}
          >
            <option value="">{t('form.choose')}</option>
            {activityTypes.map((code) => (
              <option key={code} value={code}>
                {text.activityType(code)}
              </option>
            ))}
            {values.activityTypeId && !activityTypes.includes(values.activityTypeId) && (
              <option value={values.activityTypeId}>{text.activityType(values.activityTypeId)}</option>
            )}
          </select>
          <FieldError id={`${ids}-activityTypeId-error`} error={errors.activityTypeId} />
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={ui.label}>{t('form.place')}</legend>
        <p className={ui.hint}>{t('form.placeHint')}</p>
        <div className={ui.row}>
          <button type="button" className={cx(ui.button, ui.secondary, ui.small)} onClick={locate} disabled={position.status === 'locating'}>
            <LocateFixed size={16} aria-hidden="true" />
            {t('form.useMyPosition')}
          </button>
          {values.location && <span className={cx(ui.hint, 'tabular')}>{t('form.placeChosen')}</span>}
        </div>
        <MapBoundary>
          <Suspense fallback={<div className={cx(ui.skeleton, styles.mapSkeleton)} />}>
            <PlacePicker
              value={values.location}
              start={position.status === 'located' ? position.position : undefined}
              onChange={(place) => update('location', place)}
            />
          </Suspense>
        </MapBoundary>
        <span id={`${ids}-location`} tabIndex={-1} />
        <FieldError id={`${ids}-location-error`} error={errors.location} />
      </fieldset>

      <div className={styles.threeColumns}>
        {(['startsAt', 'endsAt', 'joiningDeadline'] as const).map((name) => (
          <div key={name} className={ui.field}>
            <label htmlFor={`${ids}-${name}`} className={ui.label}>
              {t(`form.${name}`)}
            </label>
            <input {...field(name)} type="datetime-local" className={ui.input} value={values[name]} onChange={(e) => update(name, e.target.value)} />
            <FieldError id={`${ids}-${name}-error`} error={errors[name]} />
          </div>
        ))}
      </div>

      <div className={styles.twoColumns}>
        <div className={ui.field}>
          <label htmlFor={`${ids}-capacity`} className={ui.label}>
            {t('form.capacity')}
          </label>
          <input
            {...field('capacity')}
            type="number"
            inputMode="numeric"
            min={MIN_CAPACITY}
            max={MAX_CAPACITY}
            className={ui.input}
            value={values.capacity}
            onChange={(e) => update('capacity', e.target.value)}
          />
          <span className={ui.hint}>{t('form.capacityHint')}</span>
          <FieldError id={`${ids}-capacity-error`} error={errors.capacity} />
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={values.requiresApproval} onChange={(e) => update('requiresApproval', e.target.checked)} />
          <span>
            <span className={ui.label}>{t('form.requiresApproval')}</span>
            <span className={cx(ui.hint, styles.block)}>{t('form.requiresApprovalHint')}</span>
          </span>
        </label>
      </div>

      <div className={ui.field}>
        <label htmlFor={`${ids}-description`} className={ui.label}>
          {t('form.description')}
        </label>
        <textarea {...field('description')} className={ui.input} value={values.description} onChange={(e) => update('description', e.target.value)} />
      </div>

      <div aria-live="assertive">{summary && <p className={ui.error}>{summary}</p>}</div>

      <div className={cx(ui.actions, styles.submit)}>
        <button type="submit" value="publish" className={cx(ui.button, ui.sun)} disabled={busy}>
          {editing ? t('form.saveAndPublish') : t('form.publish')}
        </button>
        <button type="submit" value="draft" className={cx(ui.button, ui.secondary)} disabled={busy}>
          {editing ? t('form.saveChanges') : t('form.saveDraft')}
        </button>
      </div>
    </form>
  );
}

/** Creating a happening: save as a hidden draft or publish at once. */
export function NewHappening() {
  const { t } = useTranslation();
  const initial = useMemo(() => defaultValues(), []);
  return (
    <>
      <PageHero>
        <Link to="/organize" className={cx(ui.button, ui.onDark, ui.small, styles.back)}>
          <ChevronLeft size={18} aria-hidden="true" />
          {t('organize.title')}
        </Link>
        <h1>{t('form.newTitle')}</h1>
      </PageHero>
      <div className={ui.page}>
        <Form initial={initial} />
      </div>
    </>
  );
}

/** Editing a happening: before the first publish the content changes; afterwards the edits wait in the draft. */
export function EditHappening() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const happening = api.useHappeningQuery(id);
  const draft = api.useDraftQuery(id);
  const initial = useMemo(() => (draft.data ? valuesOf(draft.data.content) : undefined), [draft.data]);
  return (
    <>
      <PageHero>
        <Link to={`/organize/${id}`} className={cx(ui.button, ui.onDark, ui.small, styles.back)}>
          <ChevronLeft size={18} aria-hidden="true" />
          {t('common.back')}
        </Link>
        <h1>{t('form.editTitle')}</h1>
      </PageHero>
      <div className={ui.page}>
        {(draft.isLoading || happening.isLoading) && <div className={cx(ui.skeleton, styles.mapSkeleton)} aria-busy="true" />}
        {(draft.isError || happening.isError) && !initial && <p className={ui.error}>{t('common.loadFailed')}</p>}
        {initial && happening.data && <Form key={draft.fulfilledTimeStamp} initial={initial} happening={happening.data} />}
      </div>
    </>
  );
}
