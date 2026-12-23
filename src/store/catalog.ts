import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CatalogCategory } from '../api/types';

/** The Activity Catalog per country, fetched once and kept (until the app version changes). */
export interface CatalogState {
  readonly byCountry: Readonly<Record<string, { readonly categories: readonly CatalogCategory[]; readonly appVersion: string }>>;
}

const initialState: CatalogState = { byCountry: {} };

/** Kept catalogs. */
export const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    catalogLoaded(state, action: PayloadAction<{ country: string; categories: readonly CatalogCategory[]; appVersion: string }>) {
      const { country, categories, appVersion } = action.payload;
      return { byCountry: { ...state.byCountry, [country]: { categories, appVersion } } };
    },
  },
});

export const { catalogLoaded } = catalogSlice.actions;
