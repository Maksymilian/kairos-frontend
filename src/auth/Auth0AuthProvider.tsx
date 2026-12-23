import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { useLayoutEffect, useMemo, type ReactNode } from 'react';
import { AuthContext, type AuthState } from './auth-context';
import { setTokenGetter } from './token';

const DOMAIN = import.meta.env.VITE_AUTH0_DOMAIN;
const CLIENT_ID = import.meta.env.VITE_AUTH0_CLIENT_ID;
const AUDIENCE = import.meta.env.VITE_AUTH0_AUDIENCE;

/**
 * Login with Auth0 (Authorization Code + PKCE), against the tenant and API audience the backend validates. Refresh
 * tokens rotate and are kept in localStorage, so a reload or an offline period doesn't need a new login.
 */
export function Auth0AuthProvider({ children }: { children: ReactNode }) {
  if (!DOMAIN || !CLIENT_ID || !AUDIENCE) {
    const misconfigured: AuthState = {
      status: 'misconfigured',
      logIn: () => undefined,
      logOut: () => undefined,
      error: 'Set VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID and VITE_AUTH0_AUDIENCE in .env (see .env.example).',
    };
    return <AuthContext.Provider value={misconfigured}>{children}</AuthContext.Provider>;
  }
  return (
    <Auth0Provider
      domain={DOMAIN}
      clientId={CLIENT_ID}
      authorizationParams={{ redirect_uri: window.location.origin, audience: AUDIENCE }}
      useRefreshTokens
      useRefreshTokensFallback={false}
      cacheLocation="localstorage"
      onRedirectCallback={(state) => window.history.replaceState({}, '', (state?.returnTo as string | undefined) ?? '/')}
    >
      <Auth0Bridge>{children}</Auth0Bridge>
    </Auth0Provider>
  );
}

/** Hands Auth0's login state and access tokens to the app (exported for tests). */
export function Auth0Bridge({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, user, error, loginWithRedirect, logout, getAccessTokenSilently } = useAuth0();

  // A layout effect runs before every child's effect, so the token is there when SessionGate records the session.
  useLayoutEffect(() => {
    setTokenGetter(
      isAuthenticated
        ? async () => {
            const token = await getAccessTokenSilently();
            if (!token) throw new Error('No access token');
            return token;
          }
        : undefined,
    );
  }, [isAuthenticated, getAccessTokenSilently]);

  const value = useMemo<AuthState>(
    () => ({
      status: isLoading ? 'loading' : isAuthenticated ? 'authenticated' : 'anonymous',
      subject: user?.sub,
      error: error?.message,
      logIn: (signUp = false) =>
        void loginWithRedirect({
          appState: { returnTo: window.location.pathname },
          authorizationParams: signUp ? { screen_hint: 'signup' } : {},
        }),
      logOut: () => void logout({ logoutParams: { returnTo: window.location.origin } }),
    }),
    [isLoading, isAuthenticated, user?.sub, error?.message, loginWithRedirect, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
