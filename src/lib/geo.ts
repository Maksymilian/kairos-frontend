/** A point in WGS 84. */
export interface LngLat {
  readonly longitude: number;
  readonly latitude: number;
}

/** Warsaw, where the map starts before the user shares a position (PRODUCT.md: the pilot city). */
export const WARSAW: LngLat = { longitude: 21.0122, latitude: 52.2297 };

const EARTH_RADIUS_METERS = 6_371_000;

/** Returns a GeoJSON polygon approximating a circle, for drawing the search radius. */
export function circlePolygon(center: LngLat, radiusMeters: number, steps = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  const latitude = (center.latitude * Math.PI) / 180;
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dx = (radiusMeters * Math.cos(angle)) / (EARTH_RADIUS_METERS * Math.cos(latitude));
    const dy = (radiusMeters * Math.sin(angle)) / EARTH_RADIUS_METERS;
    ring.push([center.longitude + (dx * 180) / Math.PI, center.latitude + (dy * 180) / Math.PI]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** Returns the zoom level at which a radius roughly fills a map of the given height. */
export function zoomForRadius(radiusMeters: number, latitude: number, heightPx: number): number {
  const metersPerPixelAtZoom0 = (156_543.03392 * Math.cos((latitude * Math.PI) / 180)) / 1;
  return Math.max(3, Math.min(17, Math.log2((metersPerPixelAtZoom0 * heightPx) / (radiusMeters * 2.4))));
}
