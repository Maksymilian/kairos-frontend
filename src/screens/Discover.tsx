import { LocateFixed, RefreshCw, Search } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/api';
import { CategoryChips } from '../components/CategoryChips';
import { HappeningRow } from '../components/HappeningRow';
import { MapBoundary } from '../components/MapBoundary';
import { PageHero } from '../components/PageHero';
import { RadiusSlider } from '../components/RadiusSlider';
import { SlotsBadge } from '../components/StatusBadge';
import ui from '../components/ui.module.css';
import { useCatalog } from '../hooks/useCatalog';
import { useOnline } from '../hooks/useOnline';
import { usePosition } from '../hooks/usePosition';
import { countryAt } from '../lib/country';
import { cx } from '../lib/cx';
import type { LngLat } from '../lib/geo';
import { formatDistance } from '../lib/radius';
import { categoriesCleared, categoryToggled, countryFound, radiusChosen } from '../store/prefs';
import { useAppDispatch, useAppSelector } from '../store/store';
import styles from './Discover.module.css';
import { locale } from '../i18n/i18n';

const DiscoverMap = lazy(async () => ({ default: (await import('../components/maps')).DiscoverMap }));

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function metersBetween(a: LngLat, b: LngLat): number {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

/** Nearby search: the user's position, a radius they choose (500 m – 10 km), categories, results on a map and in a list. */
export function Discover() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const online = useOnline();
  const { radiusMeters, categoryIds, location } = useAppSelector((state) => state.prefs);
  const { state: position, locate, searchAt } = usePosition();
  const catalog = useCatalog();
  const [mapCentre, setMapCentre] = useState<LngLat>();
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);

  const centre = position.status === 'located' ? position.position : undefined;
  const radius = useDebounced(radiusMeters, 350);
  const selectedCategories = useDebounced(categoryIds, 250);
  const notAvailable = catalog.status === 'ready' && catalog.categories.length === 0;

  useEffect(() => {
    if (centre) dispatch(countryFound(countryAt(centre.longitude, centre.latitude)));
  }, [centre, dispatch]);

  // The user agreed after login: search around them straight away instead of waiting for a tap.
  useEffect(() => {
    if (location === 'granted' && position.status === 'idle') locate();
  }, [location, position.status, locate]);

  const query = useMemo(
    () => (centre ? { longitude: centre.longitude, latitude: centre.latitude, radiusMeters: radius, categoryIds: [...selectedCategories].sort() } : undefined),
    [centre, radius, selectedCategories],
  );
  const nearby = api.useNearbyQuery(query ?? { longitude: 0, latitude: 0, radiusMeters: 0, categoryIds: [] }, { skip: !query || notAvailable });
  const results = nearby.data ?? [];

  const movedAway = mapCentre !== undefined && (!centre || metersBetween(mapCentre, centre) > Math.max(400, radiusMeters * 0.3));

  function select(ids: readonly string[]) {
    setSelectedIds(ids);
    const first = ids[0];
    if (first) resultsRef.current?.querySelector(`[data-id="${first}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  return (
    <div className={styles.discover}>
      <section className={styles.controls} aria-labelledby="discover-title">
        <PageHero wide>
          <div className={styles.heading}>
            <h1 id="discover-title">{t('discover.title')}</h1>
            {position.status === 'located' && (
              <button type="button" className={cx(ui.button, ui.onDark, ui.small)} onClick={locate}>
                <RefreshCw size={16} aria-hidden="true" />
                {t('discover.updateLocation')}
              </button>
            )}
          </div>

          {position.status !== 'located' && (
            <div className={styles.locate}>
              <p className={styles.locateLead}>{t('discover.locateLead')}</p>
              <button type="button" className={cx(ui.button, ui.sun, styles.locateButton)} onClick={locate} disabled={position.status === 'locating'}>
                <LocateFixed size={18} aria-hidden="true" />
                {position.status === 'locating' ? t('discover.locating') : t('discover.useLocation')}
              </button>
              <p className={styles.locateHint} aria-live="polite">
                {position.status === 'denied' && t('discover.locationDenied')}
                {position.status === 'unavailable' && t('discover.locationUnavailable')}
                {(position.status === 'idle' || position.status === 'locating') && t('discover.locationPrivacy')}
              </p>
            </div>
          )}
        </PageHero>

        <div className={styles.filters}>
          <RadiusSlider value={radiusMeters} onChange={(meters) => dispatch(radiusChosen(meters))} />

          {catalog.status === 'ready' && catalog.categories.length > 0 && (
            <CategoryChips
              categories={catalog.categories}
              selected={categoryIds}
              onToggle={(categoryId) => dispatch(categoryToggled(categoryId))}
              onClear={() => dispatch(categoriesCleared())}
            />
          )}
          {catalog.status === 'loading' && <div className={cx(ui.skeleton, styles.chipsSkeleton)} aria-hidden="true" />}
          {catalog.status === 'error' && <p className={ui.error}>{t('catalog.failed')}</p>}
        </div>
      </section>

      <section className={styles.map} aria-label={t('discover.mapLabel')}>
        <MapBoundary>
          <Suspense fallback={<div className={cx(ui.skeleton, styles.mapSkeleton)} />}>
            <DiscoverMap
              center={centre}
              radiusMeters={radiusMeters}
              results={results}
              selectedIds={selectedIds}
              onSelect={select}
              onCentreChange={setMapCentre}
              showPosition={position.status === 'located' && position.source === 'device'}
            />
          </Suspense>
        </MapBoundary>
        {movedAway && mapCentre && (
          <button type="button" className={cx(ui.button, styles.searchHere)} onClick={() => searchAt(mapCentre)}>
            <Search size={18} aria-hidden="true" />
            {t('discover.searchHere')}
          </button>
        )}
      </section>

      <section className={styles.results} aria-labelledby="results-title" ref={resultsRef}>
        <h2 id="results-title" className={styles.resultsTitle} aria-live="polite">
          {!query
            ? t('discover.noPositionYet')
            : nearby.isFetching && !nearby.data
              ? t('discover.searching')
              : t('discover.resultCount', { count: results.length, radius: formatDistance(radius, locale()) })}
        </h2>
        {!online && nearby.data && <p className={ui.hint}>{t('discover.offlineResults')}</p>}
        {notAvailable && (
          <div className={ui.empty}>
            <p>{t('catalog.notAvailable')}</p>
          </div>
        )}
        {query && nearby.isFetching && !nearby.data && (
          <ul className={ui.list} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li key={i} className={cx(ui.skeleton, styles.rowSkeleton)} />
            ))}
          </ul>
        )}
        {query && nearby.isError && !nearby.data && <p className={ui.error}>{online ? t('discover.failed') : t('discover.offlineNoResults')}</p>}
        {query && nearby.data && results.length === 0 && !notAvailable && (
          <div className={ui.empty}>
            <p>{t('discover.empty')}</p>
            {radiusMeters < 10_000 && (
              <button type="button" className={cx(ui.button, ui.secondary, ui.small)} onClick={() => dispatch(radiusChosen(Math.min(10_000, radiusMeters * 2)))}>
                {t('discover.widen')}
              </button>
            )}
          </div>
        )}
        {results.length > 0 && (
          <ul className={ui.list}>
            {results.map((result) => (
              <li key={result.happeningId} data-id={result.happeningId}>
                <HappeningRow
                  to={`/happenings/${result.happeningId}`}
                  title={result.title}
                  categoryId={result.categoryId}
                  activityTypeId={result.activityTypeId}
                  startsAt={result.startsAt}
                  place={t('discover.away', { distance: formatDistance(result.distanceMeters, locale()) })}
                  selected={selectedIds.includes(result.happeningId)}
                  badges={
                    <>
                      <SlotsBadge available={result.availableSlots} />
                      {result.replacementRequired && <span className={cx(ui.badge, ui.badgeWarn)}>{t('discover.replacement')}</span>}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
