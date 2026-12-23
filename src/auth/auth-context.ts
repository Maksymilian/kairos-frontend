import { createContext, useContext } from 'react';

/** The login as the app sees it, whichever provider is active. */
export interface AuthState {
  readonly status: 'loading' | 'anonymous' | 'authenticated' | 'misconfigured';
  /** The login's subject (Auth0 `sub`), to tell accounts apart on this device. */
  readonly subject?: string;
  /** Opens the login page (Authorization Code + PKCE); `signUp` opens the sign-up tab. */
  readonly logIn: (signUp?: boolean) => void;
  readonly logOut: () => void;
  readonly error?: string;
}

/** The active login. */
export const AuthContext = createContext<AuthState>({ status: 'loading', logIn: () => undefined, logOut: () => undefined });

/** Returns the active login. */
export function useAuth(): AuthState {
  return useContext(AuthContext);
}
