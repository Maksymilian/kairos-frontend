import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { useDispatch, useSelector } from 'react-redux';
import { createMigrate, FLUSH, PAUSE, PERSIST, persistReducer, persistStore, PURGE, REGISTER, REHYDRATE } from 'redux-persist';
import { api } from '../api/api';
import { outboxSlice } from '../outbox/outbox';
import { catalogSlice } from './catalog';
import { idbStorage } from './idb-storage';
import { nicknamesSlice } from './nicknames';
import { prefsSlice } from './prefs';
import { sessionSlice } from './session';

const rootReducer = combineReducers({
  [api.reducerPath]: api.reducer,
  prefs: prefsSlice.reducer,
  catalog: catalogSlice.reducer,
  nicknames: nicknamesSlice.reducer,
  session: sessionSlice.reducer,
  outbox: outboxSlice.reducer,
});

/** The whole app state. */
export type RootState = ReturnType<typeof rootReducer>;

// Version 2: Gathering became Happening and Participation became Meeting; state saved before (queued writes with
// `gatheringId`, cached answers) no longer fits, so it is dropped once.
const migrate = createMigrate({ 2: () => undefined });

const persistedReducer = persistReducer<RootState>({ key: 'oryo', version: 2, storage: idbStorage, throttle: 500, migrate }, rootReducer);

/** Creates the store; tests pass a state to start from. */
export function createStore(preloadedState?: Partial<RootState>) {
  const store = configureStore({
    reducer: persistedReducer,
    preloadedState: preloadedState as never,
    middleware: (getDefault) =>
      getDefault({ serializableCheck: { ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER] } }).concat(api.middleware),
  });
  setupListeners(store.dispatch);
  return store;
}

/** The app's store. */
export const store = createStore();

/** Persists the store in IndexedDB. */
export const persistor = persistStore(store);

/** The store type, also for tests. */
export type AppStore = ReturnType<typeof createStore>;

/** Dispatch with thunks. */
export type AppDispatch = AppStore['dispatch'];

/** Typed useDispatch. */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();

/** Typed useSelector. */
export const useAppSelector = useSelector.withTypes<RootState>();
