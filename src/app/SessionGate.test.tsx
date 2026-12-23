import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '../auth/auth-context';
import { setTokenGetter } from '../auth/token';
import { createStore } from '../store/store';
import { SessionGate } from './SessionGate';

function renderGate(auth: AuthState, store = createStore()) {
  return render(
    <Provider store={store}>
      <AuthContext.Provider value={auth}>
        <SessionGate>
          <p>The app</p>
        </SessionGate>
      </AuthContext.Provider>
    </Provider>,
  );
}

const loggedIn: AuthState = { status: 'authenticated', subject: 'auth0|anna', logIn: () => undefined, logOut: () => undefined };

describe('SessionGate', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setTokenGetter(async () => 'token');
    fetchMock = vi.fn(async (url: string) => {
      if (url === '/web/identity/session') return Response.json({ userAccountId: 'a1', emailStatus: 'PROVIDED' });
      if (url === '/web/profiles/me') return Response.json({ id: 'p1', nickname: 'WesołyPingwin', nicknameKey: 'n0003', visibility: 'PUBLIC' });
      return new Response(null, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenGetter(undefined);
  });

  it('shows the landing page to visitors', () => {
    renderGate({ status: 'anonymous', logIn: () => undefined, logOut: () => undefined });
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByText('The app')).not.toBeInTheDocument();
  });

  it('records the session once and keeps unverified users at the verification gate', async () => {
    renderGate(loggedIn);
    expect(await screen.findByRole('heading', { name: 'Confirm your e-mail address' })).toBeInTheDocument();
    expect(await screen.findByText('Your nickname: WesołyPingwin')).toBeInTheDocument();
    expect(screen.queryByText('The app')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === '/web/identity/session')).toHaveLength(1);
  });

  it('lets verified users in', async () => {
    fetchMock.mockImplementation(async () => Response.json({ userAccountId: 'a1', emailStatus: 'VERIFIED' }));
    renderGate(loggedIn);
    expect(await screen.findByText('The app')).toBeInTheDocument();
  });

  it('offers to try again when Oryo is unreachable, and gets in once it answers', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockImplementation(async () => Response.json({ userAccountId: 'a1', emailStatus: 'VERIFIED' }));
    renderGate(loggedIn);
    expect(await screen.findByText("Oryo can't be reached right now. Please try again in a moment.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('The app')).toBeInTheDocument();
  });

  describe('the location question, right after login', () => {
    const verified = async () => Response.json({ userAccountId: 'a1', emailStatus: 'VERIFIED' });

    function stubBrowser(answer: 'allow' | 'refuse') {
      const persist = vi.fn(async () => true);
      const getCurrentPosition = vi.fn((ok: PositionCallback, fail: PositionErrorCallback) => {
        if (answer === 'allow') ok({ coords: { latitude: 52.2297, longitude: 21.0122 } } as GeolocationPosition);
        else fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
      });
      Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
      Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
      return { persist, getCurrentPosition };
    }

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'geolocation');
      Reflect.deleteProperty(navigator, 'storage');
    });

    it('asks once, remembers a yes on this device, asks the browser to keep it, and lets the user in', async () => {
      const { persist } = stubBrowser('allow');
      fetchMock.mockImplementation(verified);
      const store = createStore();
      renderGate(loggedIn, store);
      expect(await screen.findByRole('heading', { name: 'Happenings around you' })).toBeInTheDocument();
      expect(screen.queryByText('The app')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
      expect(await screen.findByText('The app')).toBeInTheDocument();
      expect(store.getState().prefs.location).toBe('granted');
      expect(persist).toHaveBeenCalled();
    });

    it('remembers a refusal in the browser as no, and lets the user in without location', async () => {
      stubBrowser('refuse');
      fetchMock.mockImplementation(verified);
      const store = createStore();
      renderGate(loggedIn, store);
      fireEvent.click(await screen.findByRole('button', { name: 'Use my location' }));
      expect(await screen.findByText('The app')).toBeInTheDocument();
      expect(store.getState().prefs.location).toBe('declined');
    });

    it('lets the user skip it without asking the browser', async () => {
      const { getCurrentPosition } = stubBrowser('allow');
      fetchMock.mockImplementation(verified);
      const store = createStore();
      renderGate(loggedIn, store);
      fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
      expect(await screen.findByText('The app')).toBeInTheDocument();
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(store.getState().prefs.location).toBe('declined');
    });
  });

  it('says so when the backend refuses the login, and offers a new login instead of a retry', async () => {
    const logOut = vi.fn();
    fetchMock.mockImplementation(async () => Response.json({ message: 'Unauthorized' }, { status: 401 }));
    renderGate({ ...loggedIn, logOut });
    expect(await screen.findByText("Oryo couldn't confirm your login. Log out and log in again.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(logOut).toHaveBeenCalled();
  });
});
