import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { LocateFixed } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import MapGL, { Layer, Marker, NavigationControl, Source, type MapRef } from 'react-map-gl/maplibre';
import type { NearbyHappening } from '../api/types';
import { useCatalogText } from '../i18n/catalog-text';
import { circlePolygon, WARSAW, type LngLat } from '../lib/geo';
import { CategoryIcon } from './CategoryIcon';
import styles from './maps.module.css';

// MapLibre looks for its worker next to its own script, which bundling moves; give it the bundled worker instead.
setWorkerUrl(workerUrl);

/** OpenFreeMap's free vector style (no key, OpenStreetMap data). */
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

// The approximate location is a ~300 m cell (backend ADR 0022); drawn as a circle of this radius.
const APPROXIMATE_RADIUS_METERS = 300;

function boundsOf(center: LngLat, radiusMeters: number): [[number, number], [number, number]] {
  const ring = circlePolygon(center, radiusMeters, 16).geometry.coordinates[0] ?? [];
  const longitudes = ring.map((point) => point[0] ?? center.longitude);
  const latitudes = ring.map((point) => point[1] ?? center.latitude);
  return [
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)],
  ];
}

function CircleLayer({ id, center, radiusMeters, emphasis }: { id: string; center: LngLat; radiusMeters: number; emphasis: 'search' | 'area' }) {
  const data = useMemo(() => circlePolygon(center, radiusMeters), [center, radiusMeters]);
  return (
    <Source id={id} type="geojson" data={data}>
      <Layer id={`${id}-fill`} type="fill" paint={{ 'fill-color': '#009E98', 'fill-opacity': emphasis === 'search' ? 0.08 : 0.18 }} />
      <Layer id={`${id}-line`} type="line" paint={{ 'line-color': '#009E98', 'line-width': 2, 'line-dasharray': emphasis === 'search' ? [2, 2] : [1, 0] }} />
    </Source>
  );
}

/** Groups results sitting in the same ~300 m cell into one pin. shortcut: no zoom-based clustering; add it when pins crowd. */
function groupByCell(results: readonly NearbyHappening[]) {
  const groups = new Map<string, NearbyHappening[]>();
  for (const result of results) {
    const key = `${result.approximateLocation.longitude.toFixed(5)},${result.approximateLocation.latitude.toFixed(5)}`;
    groups.set(key, [...(groups.get(key) ?? []), result]);
  }
  return [...groups.values()];
}

/**
 * The discovery map: the user's position, the search radius and one pin per result (category icon). Pins are buttons;
 * the list next to the map offers the same results for keyboard and screen-reader users.
 */
export function DiscoverMap({
  center,
  radiusMeters,
  results,
  selectedIds,
  onSelect,
  onCentreChange,
  showPosition,
}: {
  center: LngLat | undefined;
  radiusMeters: number;
  results: readonly NearbyHappening[];
  selectedIds: readonly string[];
  onSelect: (happeningIds: readonly string[]) => void;
  onCentreChange: (centre: LngLat) => void;
  showPosition: boolean;
}) {
  const { t } = useTranslation();
  const text = useCatalogText();
  const map = useRef<MapRef>(null);
  const focus = center ?? WARSAW;

  useEffect(() => {
    if (!center) return;
    map.current?.fitBounds(boundsOf(center, radiusMeters), { padding: 32, duration: 400 });
  }, [center, radiusMeters]);

  return (
    <div className={styles.frame} role="region" aria-label={t('discover.mapLabel')}>
      <MapGL
        ref={map}
        initialViewState={{ longitude: focus.longitude, latitude: focus.latitude, zoom: center ? 12.5 : 11 }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={{ compact: true }}
        // The frame's size may arrive after the map starts (lazy CSS), so measure again once loaded.
        onLoad={(event) => event.target.resize()}
        onMoveEnd={(event) => onCentreChange({ longitude: event.viewState.longitude, latitude: event.viewState.latitude })}
      >
        <NavigationControl position="top-right" showCompass={false} />
        {center && <CircleLayer id="search-radius" center={center} radiusMeters={radiusMeters} emphasis="search" />}
        {center && showPosition && (
          <Marker longitude={center.longitude} latitude={center.latitude} anchor="center">
            <span className={styles.me} role="img" aria-label={t('discover.yourPosition')}>
              <LocateFixed size={14} aria-hidden="true" />
            </span>
          </Marker>
        )}
        {groupByCell(results).map((group) => {
          const [first] = group;
          if (!first) return null;
          const ids = group.map((result) => result.happeningId);
          const selected = ids.some((id) => selectedIds.includes(id));
          const label =
            group.length === 1
              ? `${first.title}, ${text.activityType(first.activityTypeId)}`
              : t('discover.pinGroup', { count: group.length, titles: group.map((result) => result.title).join(', ') });
          return (
            <Marker key={ids.join()} longitude={first.approximateLocation.longitude} latitude={first.approximateLocation.latitude} anchor="bottom">
              <button
                type="button"
                className={styles.pin}
                data-selected={selected}
                aria-pressed={selected}
                aria-label={label}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(ids);
                }}
              >
                <CategoryIcon categoryId={first.categoryId} size={18} />
                {group.length > 1 && <span className={styles.count}>{group.length}</span>}
              </button>
            </Marker>
          );
        })}
      </MapGL>
    </div>
  );
}

/** Where a happening takes place: a pin for the exact place, a shaded circle for the approximate area. */
export function PlaceMap({ location, precision, categoryId }: { location: LngLat; precision: 'EXACT' | 'APPROXIMATE'; categoryId?: string }) {
  const { t } = useTranslation();
  return (
    <div className={styles.placeFrame} role="img" aria-label={precision === 'EXACT' ? t('happening.exactPlace') : t('happening.approximatePlace')}>
      <MapGL
        initialViewState={{ longitude: location.longitude, latitude: location.latitude, zoom: precision === 'EXACT' ? 15 : 13 }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={{ compact: true }}
        // The frame's size may arrive after the map starts (lazy CSS), so measure again once loaded.
        onLoad={(event) => event.target.resize()}
        interactive={false}
      >
        {precision === 'APPROXIMATE' ? (
          <CircleLayer id="approximate-area" center={location} radiusMeters={APPROXIMATE_RADIUS_METERS} emphasis="area" />
        ) : (
          <Marker longitude={location.longitude} latitude={location.latitude} anchor="bottom">
            <span className={styles.pin} data-selected="true" aria-hidden="true">
              <CategoryIcon categoryId={categoryId} size={18} />
            </span>
          </Marker>
        )}
      </MapGL>
    </div>
  );
}

/** Picks the exact meeting point: tap the map or drag the pin. */
export function PlacePicker({ value, start, onChange }: { value: LngLat | undefined; start: LngLat | undefined; onChange: (place: LngLat) => void }) {
  const { t } = useTranslation();
  const map = useRef<MapRef>(null);
  const focus = value ?? start ?? WARSAW;

  useEffect(() => {
    const target = value ?? start;
    const current = map.current;
    // Follows a place set outside the map (e.g. "Use my position"), without moving under a pin being dragged.
    if (target && current && !current.getBounds().contains([target.longitude, target.latitude])) {
      current.flyTo({ center: [target.longitude, target.latitude], zoom: 15, duration: 400 });
    }
  }, [start, value]);

  return (
    <div className={styles.pickerFrame} role="region" aria-label={t('form.placeMapLabel')}>
      <MapGL
        ref={map}
        initialViewState={{ longitude: focus.longitude, latitude: focus.latitude, zoom: value ? 15 : 12 }}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={{ compact: true }}
        // The frame's size may arrive after the map starts (lazy CSS), so measure again once loaded.
        onLoad={(event) => event.target.resize()}
        cursor="crosshair"
        onClick={(event) => onChange({ longitude: event.lngLat.lng, latitude: event.lngLat.lat })}
      >
        <NavigationControl position="top-right" showCompass={false} />
        {value && (
          <Marker
            longitude={value.longitude}
            latitude={value.latitude}
            anchor="bottom"
            draggable
            onDragEnd={(event) => onChange({ longitude: event.lngLat.lng, latitude: event.lngLat.lat })}
          >
            <span className={styles.pin} data-selected="true" aria-hidden="true">
              <LocateFixed size={18} aria-hidden="true" />
            </span>
          </Marker>
        )}
      </MapGL>
    </div>
  );
}
