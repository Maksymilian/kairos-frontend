import { useMemo, useState, type ReactNode } from 'react';
import { AuthContext, type AuthState } from './auth-context';
import { setTokenGetter } from './token';

/** localStorage key naming the test account of the e2e login. */
export const TEST_ACCOUNT_KEY = 'oryo.e2e.account';

/**
 * Test-only login for the `e2e` Vite mode (mocked API): the account named in localStorage is logged in and its token
 * is `e2e-<account>`. Production builds never include it (main.tsx picks Auth0 outside that mode).
 */
export function TestAuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState(() => localStorage.getItem(TEST_ACCOUNT_KEY) ?? undefined);
  setTokenGetter(account ? async () => `e2e-${account}` : undefined);
  const value = useMemo<AuthState>(
    () => ({
      status: account ? 'authenticated' : 'anonymous',
      subject: account ? `e2e|${account}` : undefined,
      logIn: () => {
        localStorage.setItem(TEST_ACCOUNT_KEY, 'anna');
        setAccount('anna');
      },
      logOut: () => {
        localStorage.removeItem(TEST_ACCOUNT_KEY);
        setAccount(undefined);
      },
    }),
    [account],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
