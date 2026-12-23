import { useEffect } from 'react';
import { api } from '../api/api';
import type { CatalogCategory } from '../api/types';
import { catalogLoaded } from '../store/catalog';
import { useAppDispatch, useAppSelector } from '../store/store';

/** Bumped with every release, so a new app version fetches the catalog once more. */
export const APP_VERSION = '0.0.1';

/** The catalog of the current country, fetched once per country and app version, then kept on the device. */
export interface CatalogResult {
  readonly status: 'no-country' | 'loading' | 'ready' | 'error';
  readonly country?: string;
  readonly categories: readonly CatalogCategory[];
}

/** Returns the Activity Catalog of the user's current country (plan web-app §5). */
export function useCatalog(): CatalogResult {
  const dispatch = useAppDispatch();
  const country = useAppSelector((state) => state.prefs.country);
  const kept = useAppSelector((state) => (country ? state.catalog.byCountry[country] : undefined));
  const fresh = kept !== undefined && kept.appVersion === APP_VERSION;
  const { data, isError } = api.useCatalogQuery(country ?? '', { skip: !country || fresh });

  useEffect(() => {
    if (country && data && !fresh) dispatch(catalogLoaded({ country, categories: data.categories, appVersion: APP_VERSION }));
  }, [country, data, fresh, dispatch]);

  if (!country) return { status: 'no-country', categories: [] };
  if (kept) return { status: 'ready', country, categories: kept.categories };
  if (isError) return { status: 'error', country, categories: [] };
  return { status: 'loading', country, categories: [] };
}
