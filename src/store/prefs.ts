import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { clampRadius, DEFAULT_RADIUS_METERS } from '../lib/radius';

/** What the user chose for discovery, remembered on this device. The position itself is never stored here. */
export interface PrefsState {
  readonly radiusMeters: number;
  readonly categoryIds: readonly string[];
  /** The country of the last known position (ISO 3166-1 alpha-2), for the catalog. */
  readonly country?: string;
  /** The answer to the location question asked once after login; `granted`: discovery locates the user on opening. */
  readonly location?: 'granted' | 'declined';
}

const initialState: PrefsState = { radiusMeters: DEFAULT_RADIUS_METERS, categoryIds: [] };

/** Discovery choices: radius, selected categories, current country, the answer to the location question. */
export const prefsSlice = createSlice({
  name: 'prefs',
  initialState,
  reducers: {
    radiusChosen(state, action: PayloadAction<number>) {
      return { ...state, radiusMeters: clampRadius(action.payload) };
    },
    categoryToggled(state, action: PayloadAction<string>) {
      const selected = state.categoryIds.includes(action.payload);
      return { ...state, categoryIds: selected ? state.categoryIds.filter((id) => id !== action.payload) : [...state.categoryIds, action.payload] };
    },
    categoriesCleared(state) {
      return { ...state, categoryIds: [] };
    },
    countryFound(state, action: PayloadAction<string | undefined>) {
      return { ...state, country: action.payload };
    },
    locationAnswered(state, action: PayloadAction<'granted' | 'declined'>) {
      return { ...state, location: action.payload };
    },
  },
});

export const { radiusChosen, categoryToggled, categoriesCleared, countryFound, locationAnswered } = prefsSlice.actions;
