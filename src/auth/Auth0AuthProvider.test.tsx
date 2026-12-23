import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionGate } from '../app/SessionGate';
import { createStore } from '../store/store';
import { Auth0Bridge } from './Auth0AuthProvider';
import { setTokenGetter } from './token';

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => ({
    isLoading: false,
    isAuthenticated: true,
    user: { sub: 'auth0|anna' },
    error: undefined,
    loginWithRedirect: vi.fn(),
    logout: vi.fn(),
    getAccessTokenSilently: async () => 'auth0-token',
  }),
}));

describe('Auth0Bridge', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenGetter(undefined);
  });

  it('has the access token ready when SessionGate records the session right after login', async () => {
    const fetchMock = vi.fn(async () => Response.json({ userAccountId: 'a1', emailStatus: 'VERIFIED' }));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <Provider store={createStore()}>
        <Auth0Bridge>
          <SessionGate>
            <p>The app</p>
          </SessionGate>
        </Auth0Bridge>
      </Provider>,
    );
    expect(await screen.findByText('The app')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/web/identity/session', expect.objectContaining({ headers: { Authorization: 'Bearer auth0-token' } }));
  });
});
