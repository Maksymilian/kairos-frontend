import { lazy, Suspense, type ComponentType } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Provider } from 'react-redux';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { PersistGate } from 'redux-persist/integration/react';
import { Auth0AuthProvider } from '../auth/Auth0AuthProvider';
import { TestAuthProvider } from '../auth/TestAuthProvider';
import { i18n } from '../i18n/i18n';
import { persistor, store } from '../store/store';
import { AppShell } from './AppShell';
import { SessionGate } from './SessionGate';

// Screens load on demand, so MapLibre isn't part of the first download.
function screen(load: () => Promise<Record<string, ComponentType>>, name: string) {
  const Screen = lazy(async () => ({ default: (await load())[name] as ComponentType }));
  return (
    <Suspense fallback={null}>
      <Screen />
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    element: (
      <SessionGate>
        <AppShell />
      </SessionGate>
    ),
    children: [
      { index: true, element: screen(() => import('../screens/Discover'), 'Discover') },
      { path: 'happenings/:id', element: screen(() => import('../screens/HappeningDetails'), 'HappeningDetails') },
      { path: 'meetings', element: screen(() => import('../screens/MyMeetings'), 'MyMeetings') },
      { path: 'organize', element: screen(() => import('../screens/MyHappenings'), 'MyHappenings') },
      { path: 'organize/new', element: screen(() => import('../screens/HappeningForm'), 'NewHappening') },
      { path: 'organize/:id/edit', element: screen(() => import('../screens/HappeningForm'), 'EditHappening') },
      { path: 'organize/:id', element: screen(() => import('../screens/ManageHappening'), 'ManageHappening') },
      { path: 'me', element: screen(() => import('../screens/Me'), 'Me') },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

// The e2e mode swaps Auth0 for a test login; MODE is replaced at build time, so production keeps only Auth0.
const AuthProvider = import.meta.env.MODE === 'e2e' ? TestAuthProvider : Auth0AuthProvider;

/** The Oryo web app. */
export function App() {
  return (
    <I18nextProvider i18n={i18n}>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </PersistGate>
      </Provider>
    </I18nextProvider>
  );
}
